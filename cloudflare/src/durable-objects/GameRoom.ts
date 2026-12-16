import { DurableObject } from 'cloudflare:workers';
import {
  GameRoom,
  Player,
  Question,
  ClientQuestion,
  GameMode,
  CategoryId,
  DifficultyLevel,
  applyPlayerRoundAnswer,
  buildRoomLeaderboard,
  evaluateRoundResult,
  buildFinalMatchSummary,
  RoundResult,
  FinalMatchSummary,
  PlayerScoreSummary,
  SOCKET_EVENTS,
  isLobbyQuickMessage,
  isLobbyReaction,
  isJokerId,
  canUseJoker,
  resolveJokerEffect,
  rewardCompletionPlayers,
  LIGHTNING_WINDOW_MS,
  supportsLiveJokers,
  JokerEffect,
  JokerTactics,
  coerceCustomRoomSettings,
} from '@trivia/shared';
import { Env } from '../env';
import { encodeWsMessage, decodeWsMessage, createWsError, WsMessage } from '../websocket/protocol';
import { sanitizeString, sanitizeRoomCode, RateLimiter } from '../websocket/validation';
import { ApiService } from '../services/apiService';
import { verifyJwt, AuthUser } from '../auth/authenticate';
import { accessResponse, enforcingPlayerAccess, isGuestIdentity, PlayerAccessGate } from '../auth/playerAccess';

/** 1v1 düello / hızlı eşleşme maçlarındaki soru sayısı */
export const DUEL_TOTAL_ROUNDS = 15;

interface WsAttachment {
  playerId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  isHost: boolean;
  canSpendJokers?: boolean;
}

interface SavedRoomJoker {
  startedAt: number;
  roundNumber: number;
  effect: JokerEffect;
}
type AlarmType = 'countdown' | 'round_end' | 'intermission' | 'join_timeout' | 'lobby_autostart';

/** Eşleşen 1v1 oyuncuların odaya bağlanması için tanınan süre. */
const DUEL_JOIN_TIMEOUT_MS = 10_000;

interface AlarmContext {
  type: AlarmType;
  roundNumber?: number;
  dueAt?: number;
}

export class GameRoomDO extends DurableObject<Env> {
  private room: GameRoom | null = null;
  private questions: Question[] = [];
  private alarmContext: AlarmContext | null = null;
  private reconnectDeadlines: Record<string, number> = {};
  private isPrivateRoom: boolean = false;
  private apiService: ApiService;
  private access: PlayerAccessGate;
  private verifiedPlayers = new Set<string>();
  private funnelMatchId: string | null = null;
  /** create-match ile başlayan her 1v1 maçın tekil kimliği (erken çıkış cezası için). */
  private matchId: string | null = null;
  private rateLimiters = new WeakMap<WebSocket, RateLimiter>();
  private pendingJokers = new Set<string>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.apiService = new ApiService(env.BACKEND_API_URL, env.INTERNAL_API_SECRET);
    this.access = new PlayerAccessGate(env);

    // Restore state from persistent SQLite storage
    this.ctx.blockConcurrencyWhile(async () => {
      const storedRoom = await this.ctx.storage.get<GameRoom>('room');
      const storedQuestions = await this.ctx.storage.get<Question[]>('questions');
      const storedAlarm = await this.ctx.storage.get<AlarmContext | { type: 'reconnect_grace'; disconnectedPlayerId?: string }>('alarmContext');
      const storedPrivacy = await this.ctx.storage.get<boolean>('isPrivateRoom');
      this.verifiedPlayers = new Set(await this.ctx.storage.get<string[]>('verifiedPlayers') ?? []);
      this.funnelMatchId = await this.ctx.storage.get<string>('funnelMatchId') ?? null;
      this.matchId = await this.ctx.storage.get<string>('matchId') ?? null;

      if (storedRoom) {
        this.room = storedRoom;
        // Only rooms restored mid-round can contain effects stored under
        // individual player keys by the older Worker. Restore once off the tap path.
        if (storedRoom.status === 'question_active' && supportsLiveJokers(storedRoom.mode) && env.INTERNAL_API_SECRET) {
          await Promise.all(Object.values(storedRoom.players).filter(player => !player.isBot && !player.jokerRound?.effect).map(async player => {
            const saved = await this.ctx.storage.get<SavedRoomJoker>(`joker:${player.id}`);
            if (saved && saved.startedAt === storedRoom.roundStartedAt && saved.roundNumber === storedRoom.currentRound) {
              (player.jokerRound ??= {}).effect = saved.effect;
            }
          }));
        }
      }
      if (storedQuestions) this.questions = storedQuestions;
      this.reconnectDeadlines = await this.ctx.storage.get<Record<string, number>>('reconnectDeadlines') ?? {};
      if (storedAlarm?.type === 'reconnect_grace' && storedRoom) {
        // Recover games saved by the old scheduler, which replaced the round alarm.
        const graceAt = await this.ctx.storage.getAlarm();
        if (storedAlarm.disconnectedPlayerId && graceAt !== null) {
          this.reconnectDeadlines[storedAlarm.disconnectedPlayerId] = graceAt;
          await this.persistReconnectDeadlines();
        }
        const delay = (storedRoom.currentQuestion?.timeLimitSec || storedRoom.questionTimeSec || 15) * 1000;
        if (storedRoom.status === 'question_active') {
          await this.scheduleAlarm('round_end', (storedRoom.roundStartedAt || Date.now()) + delay - Date.now(), { roundNumber: storedRoom.currentRound });
        } else if (storedRoom.status === 'round_result') {
          await this.scheduleAlarm('intermission', 100);
        }
      } else if (storedAlarm && storedAlarm.type !== 'reconnect_grace') {
        this.alarmContext = { ...storedAlarm, dueAt: storedAlarm.dueAt ?? (await this.ctx.storage.getAlarm()) ?? Date.now() };
      }
      if (typeof storedPrivacy === 'boolean') this.isPrivateRoom = storedPrivacy;

      // Eski kayıtlardan kalan botları özel odalardan temizle
      await this.pruneBotsInCustomRoom();
    });
  }

  // --- WebSocket Upgrade & Request Handling ---
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname === 'internal' && url.pathname === '/joker-audience') {
      if (!this.env.INTERNAL_API_SECRET || request.headers.get('x-internal-secret') !== this.env.INTERNAL_API_SECRET) {
        return new Response(null, { status: 403 });
      }
      if (request.method === 'GET') return Response.json(await this.ctx.storage.get('audience') ?? {});
      if (request.method !== 'POST') return new Response(null, { status: 405 });
      const batch = await request.json<{ optionId: string; count: number }[]>();
      if (!Array.isArray(batch) || batch.length > 12) return new Response(null, { status: 400 });
      await this.ctx.storage.transaction(async tx => {
        const counts = new Map(Object.entries(await tx.get<Record<string, number>>('audience') ?? {}));
        for (const entry of batch) {
          if (typeof entry.optionId !== 'string' || !entry.optionId || entry.optionId.length > 160 ||
              !Number.isSafeInteger(entry.count) || entry.count < 1 || entry.count > 50) continue;
          counts.set(entry.optionId, Math.min(1_000_000, (counts.get(entry.optionId) ?? 0) + entry.count));
        }
        await tx.put('audience', Object.fromEntries(counts));
      });
      return new Response(null, { status: 204 });
    }

    // Health / Inspection endpoint
    if (url.pathname === '/info' || request.method === 'GET' && !request.headers.get('Upgrade')) {
      return new Response(
        JSON.stringify({
          roomCode: this.room?.code,
          status: this.room?.status || 'uninitialized',
          playersCount: this.room ? Object.keys(this.room.players).length : 0,
          connectedCount: this.ctx.getWebSockets().length,
          currentRound: this.room?.currentRound || 0,
          totalRounds: this.room?.totalRounds || 0,
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (request.method === 'POST' && url.hostname === 'internal' && url.pathname === '/create-match') {
      const data = (await request.json()) as any;
      this.verifiedPlayers.clear();
      await this.ctx.storage.delete('verifiedPlayers');
      await this.clearGameAlarms();
      this.funnelMatchId = typeof data.funnelMatchId === 'string' ? data.funnelMatchId : null;
      if (this.funnelMatchId) await this.ctx.storage.put('funnelMatchId', this.funnelMatchId);
      else await this.ctx.storage.delete('funnelMatchId');
      this.matchId = crypto.randomUUID();
      await this.ctx.storage.put('matchId', this.matchId);
      const roomCode = sanitizeRoomCode(data.roomCode || url.searchParams.get('roomCode') || '');
      this.room = {
        code: roomCode,
        mode: data.mode || 'duel',
        hostId: data.players?.[0]?.id || 'host',
        status: 'lobby',
        category: data.category || 'general_culture',
        difficulty: data.difficulty || 'medium',
        maxPlayers: 2,
        currentRound: 0,
        // 1v1 düello ve hızlı eşleşme 15 sorudur (arayüz "15 Soru" yazıyor); önceden
        // burada sabit 5 kullanıldığı için maçlar 5 soruda bitiyordu.
        totalRounds:
          Number(data.totalRounds) > 0
            ? Math.min(50, Math.floor(Number(data.totalRounds)))
            : (data.mode || 'duel') === 'duel' || data.mode === 'quick_match'
              ? DUEL_TOTAL_ROUNDS
              : 5,
        questionTimeSec: data.questionTimeSec || 15,
        penaltyForWrong: Boolean(data.penaltyForWrong),
        password: data.password || undefined,
        hasPassword: Boolean(data.password),
        players: {},
        scores: {},
      };
      if (Array.isArray(data.players)) {
        // Özel/kendi odalarında roller SADECE gerçek katılımcılardır — bot asla eklenmez!
        const allowsBots = this.room.mode === 'duel' || this.room.mode === 'quick_match';
        const acceptedPlayers = allowsBots ? data.players : data.players.filter((p: any) => !p.isBot && !String(p.id || '').startsWith('bot_'));
      // Override'a gerek yok: gerçek oyuncular WebSocket katılımıyla eklenir, botlar tamamen yok sayılır
      data.players = acceptedPlayers;
        for (const p of data.players) {
          this.room.players[p.id] = {
            id: p.id,
            username: p.username || p.displayName,
            displayName: p.displayName,
            avatarUrl: p.avatarUrl || 'av1',
            score: 0,
            currentStreak: 0,
            isReady: true,
            isHost: p.id === data.players[0].id,
            // Gerçek oyuncu, odaya WebSocket ile bağlandığında bağlı sayılır. Önceden
            // burada true yazıldığı için hiç bağlanmayan (ör. eşleşirken çarpıya
            // basan) rakip odada "hayalet" olarak kalıyor ve maç onunla başlıyordu.
            isConnected: false,
            hasAnsweredCurrentRound: false,
            totalResponseTimeMs: 0,
            correctAnswersCount: 0,
            isBot: !!p.isBot,
          };
          this.room.scores[p.id] = 0;
        }
      }
      const planned = Math.min(40, Math.max(1, Math.trunc(this.room.totalRounds || 5)));
      const questions = await this.apiService.fetchRoomQuestions(
        this.room.category,
        this.room.difficulty,
        planned + (this.getJokerTactics(this.room) ? Math.min(planned, 50 - planned) : 0),
        this.room.subCategory
      );
      this.questions = questions;
      this.room.totalRounds = Math.min(planned, this.questions.length);
      await this.persist();
      await this.ctx.storage.put('questions', this.questions);
      if (this.isDuelRoom()) await this.scheduleAlarm('join_timeout', DUEL_JOIN_TIMEOUT_MS);
      return new Response(JSON.stringify({ success: true, room: this.getSanitizedRoom() }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket Upgrade', { status: 426 });
    }

    // Authentication & Identification
    const authHeader = request.headers.get('Authorization');
    const bearerToken = authHeader?.replace(/^Bearer\s+/i, '');
    const queryToken = url.searchParams.get('token');
    const token = bearerToken || queryToken;

    const rawPlayerId = url.searchParams.get('playerId');
    const rawDisplayName = url.searchParams.get('displayName');
    const rawAvatarUrl = url.searchParams.get('avatarUrl');
    const rawRoomCode = (url.searchParams.get('roomCode') || url.pathname.split('/').pop() || '').toUpperCase();
    const mode = (url.searchParams.get('mode') as GameMode) || 'friends_private';
    const category = (url.searchParams.get('category') as CategoryId) || 'general_culture';
    const difficulty = (url.searchParams.get('difficulty') as DifficultyLevel) || 'medium';

    let authUser: AuthUser | undefined;

    if (token) {
      const authResult = await verifyJwt(token, this.env.JWT_SECRET);
      if (authResult.isValid && authResult.user) {
        authUser = authResult.user;
        if (rawAvatarUrl && rawAvatarUrl !== 'undefined') {
          authUser.avatarUrl = rawAvatarUrl;
        }
        if (rawDisplayName) {
          authUser.displayName = rawDisplayName;
        }
      }
    }

    // Support guests or query-based identity if token was not strictly provided
    if (!authUser) {
      if (enforcingPlayerAccess(this.env) && (token || (rawPlayerId && !isGuestIdentity(rawPlayerId)))) {
        return new Response('Oyuncu oturumu gerekli.', { status: 401 });
      }
      const pid = rawPlayerId || `guest_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const name = sanitizeString(rawDisplayName || `Misafir ${pid.slice(-4)}`, 30);
      authUser = {
        id: pid,
        username: name.toLowerCase().replace(/\s+/g, '_'),
        displayName: name,
        avatarUrl: rawAvatarUrl || 'av1',
        isGuest: true,
      };
    }
    if (enforcingPlayerAccess(this.env) && authUser.isGuest && !isGuestIdentity(authUser.id)) {
      return new Response('Misafir oturumu geçersiz.', { status: 401 });
    }
    const access = await this.access.check(authUser.id);
    if (access !== 'allowed') return accessResponse(access);

    // Initialize room if not already created
    if (!this.room) {
      const qpMaxPlayers = parseInt(url.searchParams.get('maxPlayers') || '', 10);
      const qpTotalRounds = parseInt(url.searchParams.get('totalRounds') || '', 10);
      const qpQuestionTime = parseInt(url.searchParams.get('questionTimeSec') || '', 10);
      const qpPenalty = url.searchParams.get('penaltyForWrong') === 'true';
      const qpPrivacy = url.searchParams.get('privacy');
      if (qpPrivacy === 'private') {
        this.isPrivateRoom = true;
      }

      // Oda kuralları istemciden gelse bile Worker'da yeniden doğrulanır.
      const result = coerceCustomRoomSettings({
        maxPlayers: qpMaxPlayers > 0 ? qpMaxPlayers : (mode === 'duel' ? 2 : 8),
        minPlayers: url.searchParams.get('minPlayers') || 2,
        totalRounds: qpTotalRounds > 0 ? qpTotalRounds : 5,
        questionTimeSec: qpQuestionTime > 0 ? qpQuestionTime : 15,
        difficulty: url.searchParams.get('difficulty') || difficulty,
        penaltyForWrong: url.searchParams.has('penaltyForWrong') ? qpPenalty : false,
        ...(url.searchParams.has('wrongPenaltyPoints') ? { wrongPenaltyPoints: url.searchParams.get('wrongPenaltyPoints') } : {}),
        readyRequired: url.searchParams.get('readyRequired') === 'true',
        autoStartSec: url.searchParams.get('autoStartSec') || 0,
        streakBonus: url.searchParams.get('streakBonus') !== 'false',
        lastRoundDouble: url.searchParams.get('lastRoundDouble') === 'true',
        tieBreaker: url.searchParams.get('tieBreaker') || 'response_time',
        noRepeatQuestions: url.searchParams.get('noRepeatQuestions') !== 'false',
      });
      if (result.error) {
        return new Response(JSON.stringify({ error: result.error, code: 'INVALID_ROOM_SETTINGS' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const rules = result.settings;

      this.room = {
        code: rawRoomCode || 'TAV-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        mode,
        hostId: authUser.id,
        status: 'lobby',
        category,
        subCategory: (url.searchParams.get('subCategory') || '').slice(0, 64) || undefined,
        // 'mixed' API tarafında desteklenen bir havuz seçimidir; tür daraltması yalnızca yazım içindir.
        difficulty: rules.difficulty as DifficultyLevel,
        maxPlayers: rules.maxPlayers,
        minPlayers: rules.minPlayers,
        currentRound: 0,
        totalRounds: rules.totalRounds,
        questionTimeSec: rules.questionTimeSec,
        penaltyForWrong: rules.penaltyForWrong ?? false,
        wrongPenaltyPoints: rules.wrongPenaltyPoints ?? 50,
        readyRequired: rules.readyRequired ?? false,
        autoStartSec: rules.autoStartSec ?? 0,
        streakBonus: rules.streakBonus !== false,
        lastRoundDouble: rules.lastRoundDouble === true,
        tieBreaker: rules.tieBreaker ?? 'response_time',
        noRepeatQuestions: rules.noRepeatQuestions !== false,
        password: url.searchParams.get('password') || undefined,
        hasPassword: Boolean(url.searchParams.get('password')),
        players: {},
        scores: {},
      };
    } else if (url.searchParams.get('privacy') === 'private' && this.room.hostId === authUser.id) {
      this.isPrivateRoom = true;
    }

    const roomCode = this.room.code;
    const isHost = this.room.hostId === authUser.id || Object.keys(this.room.players).length === 0;
    if (isHost) {
      this.room.hostId = authUser.id;
    }

    const isReconnecting = !!this.room.players[authUser.id];

    // Password enforcement for joining players
    if (this.room.password && !isHost && !isReconnecting) {
      const providedPass = url.searchParams.get('password') || '';
      if (!providedPass || providedPass !== this.room.password) {
        return new Response(
          JSON.stringify({ error: 'Oda şifrelidir. Geçerli bir şifre girin.', code: 'PASSWORD_REQUIRED' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    if (!isReconnecting) {
      // Check room full
      const playerCount = Object.keys(this.room.players).length;
      if (playerCount >= this.room.maxPlayers && !this.room.players[authUser.id]) {
        return new Response(
          JSON.stringify({ error: 'Oda dolu veya katılım kabul etmiyor' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }

      let team: 'red' | 'blue' | undefined;
      if (this.room.mode === 'team_battle') {
        const redCount = Object.values(this.room.players).filter((p) => p.team === 'red').length;
        const blueCount = Object.values(this.room.players).filter((p) => p.team === 'blue').length;
        team = redCount <= blueCount ? 'red' : 'blue';
      }

      const newPlayer: Player = {
        id: authUser.id,
        username: authUser.username,
        displayName: authUser.displayName || authUser.username,
        avatarUrl: authUser.avatarUrl || 'av1',
        score: 0,
        currentStreak: 0,
        isReady: isHost, // Host is ready by default
        isHost,
        team,
        isConnected: true,
        hasAnsweredCurrentRound: false,
        totalResponseTimeMs: 0,
        correctAnswersCount: 0,
      };

      this.room.players[authUser.id] = newPlayer;
      this.room.scores[authUser.id] = 0;
    } else {
      // Reconnection
      const existing = this.room.players[authUser.id];
      existing.isConnected = true;
      if (Object.hasOwn(this.reconnectDeadlines, authUser.id)) {
        delete this.reconnectDeadlines[authUser.id];
        await this.persistReconnectDeadlines();
        await this.armNextAlarm();
      }
      if (authUser.displayName) existing.displayName = authUser.displayName;
      if (authUser.avatarUrl) existing.avatarUrl = authUser.avatarUrl;
    }

    await this.persist();

    // Close and prune any existing websockets for this player to prevent multiple active connections
    const existingPlayerSockets = this.ctx.getWebSockets(`player:${authUser.id}`);
    for (const oldWs of existingPlayerSockets) {
      try {
        oldWs.close(1000, 'Replaced by new connection');
      } catch {}
    }

    // Accept WebSocket pair with Hibernation
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];

    const tags = [`player:${authUser.id}`, `room:${roomCode}`];
    this.ctx.acceptWebSocket(server, tags);

    const attachment: WsAttachment = {
      playerId: authUser.id,
      username: authUser.username,
      displayName: authUser.displayName || authUser.username,
      avatarUrl: authUser.avatarUrl,
      isHost,
      canSpendJokers: !authUser.isGuest && !isGuestIdentity(authUser.id) && !authUser.id.startsWith('bot_'),
    };
    server.serializeAttachment(attachment);
    if (!authUser.isGuest && !this.verifiedPlayers.has(authUser.id)) {
      this.verifiedPlayers.add(authUser.id);
      await this.ctx.storage.put('verifiedPlayers', [...this.verifiedPlayers]);
    }

    // Broadcast update to room
    if (isReconnecting) {
      this.broadcast(SOCKET_EVENTS.PLAYER_RECONNECTED, {
        playerId: authUser.id,
        username: authUser.username,
      });
    }

    this.broadcastStateSync();
    if (this.room.status === 'lobby' && !this.isDuelRoom()) await this.syncAutoStartAlarm();

    // In 1v1 duel or quick match, auto-start countdown when all expected human players have connected
    if (this.room.mode === 'duel' || this.room.mode === 'quick_match') {
      const humanPlayers = Object.values(this.room.players).filter((p) => !p.isBot);
      const connectedHumans = humanPlayers.filter((p) => p.isConnected);
      if (humanPlayers.length > 0 && connectedHumans.length >= humanPlayers.length && this.room.status === 'lobby') {
        await this.autoStartDuel();
      }
    }

    // If game is in progress and round is active, send current question to the reconnected player
    if (this.room.status === 'question_active' && this.room.currentQuestion) {
      const clientQ = await this.getQuestionForSocket(attachment);
      if (clientQ) {
        server.send(encodeWsMessage(SOCKET_EVENTS.QUESTION_START, clientQ));
      }
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  // --- WebSocket Hibernation Event Handlers ---
  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    let limiter = this.rateLimiters.get(ws);
    if (!limiter) {
      limiter = new RateLimiter(20, 1000);
      this.rateLimiters.set(ws, limiter);
    }
    if (!limiter.check()) {
      ws.send(createWsError('Çok fazla istek gönderildi, lütfen yavaşlayın', 'RATE_LIMITED'));
      return;
    }

    const envelope = decodeWsMessage(message);
    if (!envelope) {
      ws.send(createWsError('Geçersiz mesaj formatı', 'INVALID_MESSAGE'));
      return;
    }

    const attachment = ws.deserializeAttachment() as WsAttachment | null;
    if (!attachment || !attachment.playerId) {
      ws.send(createWsError('Kimlik doğrulanamadı', 'UNAUTHORIZED', envelope.requestId));
      return;
    }

    const playerId = attachment.playerId;
    const access = await this.access.check(playerId, ws);
    if (access !== 'allowed') {
      ws.send(createWsError(access === 'restricted' ? 'Oyun erişimi kısıtlı.' : 'Oyun erişimi doğrulanamadı.',
        access === 'restricted' ? 'ACCOUNT_RESTRICTED' : 'ACCESS_UNAVAILABLE', envelope.requestId));
      ws.close(access === 'restricted' ? 1008 : 1013);
      return;
    }

    try {
      switch (envelope.event) {
        case SOCKET_EVENTS.JOIN_ROOM:
          this.handleJoinRoom(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.LEAVE_ROOM:
          await this.handleLeaveRoom(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.TOGGLE_READY:
          await this.handleToggleReady(playerId, envelope);
          break;

        case SOCKET_EVENTS.START_GAME:
          await this.handleStartGame(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.KICK_PLAYER:
          await this.handleKickPlayer(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.MUTE_PLAYER:
          await this.handleMutePlayer(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.UPDATE_ROOM_SETTINGS:
          await this.handleUpdateRoomSettings(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.REPLAY_GAME:
          await this.handleReplayGame(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.SUBMIT_ANSWER:
          await this.handleSubmitAnswer(ws, playerId, envelope);
          break;

        case SOCKET_EVENTS.USE_JOKER:
          await this.handleUseJoker(ws, attachment, envelope);
          break;

        case SOCKET_EVENTS.SEND_EMOTE:
          this.handleSendEmote(playerId, envelope);
          break;

        case SOCKET_EVENTS.LOBBY_CHAT:
          this.handleLobbyChat(playerId, envelope);
          break;

        case 'ping':
          ws.send(JSON.stringify({ event: 'pong', timestamp: Date.now() }));
          break;

        default:
          // Unhandled event
          break;
      }
    } catch (err: any) {
      ws.send(createWsError(err?.message || 'Sunucu hatası', 'SERVER_ERROR', envelope.requestId));
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean): Promise<void> {
    const attachment = ws.deserializeAttachment() as WsAttachment | null;
    if (!attachment || !this.room) return;

    const playerId = attachment.playerId;
    const player = this.room.players[playerId];
    if (player) {
      // Check if there are other active websockets for this player
      const otherSockets = this.ctx.getWebSockets(`player:${playerId}`).filter((s) => s !== ws);
      if (otherSockets.length > 0) {
        return;
      }

      if (this.room.status === 'lobby' && this.isDuelRoom()) {
        // 1v1 maç başlamadan oyuncu koptu: rakibi bekletme, maçı iptal et.
        delete this.room.players[playerId];
        delete this.room.scores[playerId];
        await this.cancelDuelBeforeStart([player], 'left', playerId);
        return;
      }

      if (this.room.status === 'lobby') {
        // In lobby, remove disconnected player immediately so player count stays accurate
        delete this.room.players[playerId];
        delete this.room.scores[playerId];
        const remainingHumans = Object.values(this.room.players).filter((p) => !p.isBot && p.isConnected);
        if (remainingHumans.length === 0) {
          this.room.players = {};
          this.room.scores = {};
        } else if (this.room.hostId === playerId) {
          this.room.hostId = remainingHumans[0].id;
          remainingHumans[0].isHost = true;
          remainingHumans[0].isReady = true;
        }
        await this.syncAutoStartAlarm();
        await this.persist();
        this.broadcastStateSync();
        return;
      }

      player.isConnected = false;
      const gracePeriodSec = this.env.RECONNECTION_GRACE_SEC || 60;

      this.broadcast(SOCKET_EVENTS.PLAYER_DISCONNECTED, {
        playerId,
        username: player.username,
        gracePeriodSec,
      });

      await this.persist();

      // Keep the phase deadline intact while waiting for the player to reconnect.
      if (this.room.mode === 'duel' &&
          ['countdown', 'question_active', 'round_result'].includes(this.room.status)) {
        this.reconnectDeadlines = { ...this.reconnectDeadlines, [playerId]: Date.now() + gracePeriodSec * 1000 };
        await this.persistReconnectDeadlines();
        await this.armNextAlarm();
      }
    }
  }

  async webSocketError(ws: WebSocket, error: unknown): Promise<void> {
    console.warn(`[GameRoomDO] WebSocket error on room ${this.room?.code}:`, error);
  }

  // --- Authoritative Alarm Handler ---
  async alarm(): Promise<void> {
    if (!this.room || this.room.status === 'game_over') return;

    const now = Date.now();
    const expired = Object.entries(this.reconnectDeadlines).filter(([, deadline]) => deadline <= now);
    if (expired.some(([id]) => this.room?.players[id]?.isConnected === false)) {
      await this.finishGame();
      return;
    }
    if (expired.length) {
      for (const [id] of expired) delete this.reconnectDeadlines[id];
      await this.persistReconnectDeadlines();
    }

    const ctx = this.alarmContext;
    if (!ctx || (ctx.dueAt ?? now) > now) {
      await this.armNextAlarm();
      return;
    }
    this.alarmContext = null;
    await this.ctx.storage.delete('alarmContext');

    switch (ctx.type) {
      case 'countdown':
        await this.beginQuestionRound(1);
        break;

      case 'round_end':
        await this.endCurrentRound();
        break;

      case 'intermission':
        if (this.room.currentRound >= this.room.totalRounds) {
          await this.finishGame(true);
        } else {
          await this.beginQuestionRound(this.room.currentRound + 1);
        }
        break;

      case 'lobby_autostart': {
        if (this.room.status !== 'lobby' || this.isDuelRoom() || this.roomStartBlockReason()) break;
        // Otomatik başlatma sistem tarafından yürütülür; oda sahibinin soketi
        // kapansa bile lobi koşulları sağlanmışsa oyun başlar.
        await this.launchGame(null);
        break;
      }

      case 'join_timeout': {
        if (this.room.status !== 'lobby' || !this.isDuelRoom()) break;
        const missing = Object.values(this.room.players).filter((p) => !p.isBot && !p.isConnected);
        if (missing.length === 0) {
          await this.autoStartDuel();
          break;
        }
        for (const p of missing) {
          delete this.room.players[p.id];
          delete this.room.scores[p.id];
        }
        await this.cancelDuelBeforeStart(missing, 'no_show');
        break;
      }

    }
  }

  // --- Core Game Flow Methods ---
  private async handleJoinRoom(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room) return;
    // The WebSocket handshake URL only carries a short placeholder for big
    // data-URI avatars; refresh the real value from the JOIN_ROOM envelope so
    // lobby/guest opponents still see the custom profile photo
    const payloadAvatar = (envelope as any)?.payload?.avatarUrl;
    const roomPlayer = this.room.players[playerId];
    if (roomPlayer && typeof payloadAvatar === 'string' && payloadAvatar && roomPlayer.avatarUrl !== payloadAvatar) {
      roomPlayer.avatarUrl = payloadAvatar;
      await this.persist();
    }
    this.broadcastStateSync();
    if (this.room.status === 'lobby' && !this.isDuelRoom()) await this.syncAutoStartAlarm();

    // In 1v1 duel or quick match, auto-start countdown when all expected human players have connected
    if (this.room.mode === 'duel' || this.room.mode === 'quick_match') {
      const humanPlayers = Object.values(this.room.players).filter((p) => !p.isBot);
      const connectedHumans = humanPlayers.filter((p) => p.isConnected);
      if (humanPlayers.length > 0 && connectedHumans.length >= humanPlayers.length && this.room.status === 'lobby') {
        await this.autoStartDuel();
      }
    }
  }

  private async handleLeaveRoom(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room) return;

    const player = this.room.players[playerId];
    if (player && this.isDuelRoom()) {
      await this.handleDuelLeave(ws, player);
      return;
    }
    if (player) {
      delete this.room.players[playerId];
      delete this.room.scores[playerId];

      this.broadcast(SOCKET_EVENTS.PLAYER_DISCONNECTED, {
        playerId,
        username: player.username,
        isLeaving: true,
      });

      const remainingPlayers = Object.values(this.room.players);
      const connectedRemaining = remainingPlayers.filter((p) => p.isConnected);

      // If room is now empty, cancel all alarms and end game
      if (connectedRemaining.length === 0) {
        this.room.status = 'game_over';
        await this.clearGameAlarms();
      } else if (this.room.status === 'question_active' || this.room.status === 'round_result') {
        // If 1v1 mode and only 1 player remains, finish game immediately
        if (remainingPlayers.length <= 1) {
          await this.finishGame();
        } else {
          this.broadcastStateSync();
        }
      } else {
        // In lobby, reassign host if host left
        if (this.room.hostId === playerId && remainingPlayers.length > 0) {
          this.room.hostId = remainingPlayers[0].id;
          remainingPlayers[0].isHost = true;
          remainingPlayers[0].isReady = true;
        }
        await this.syncAutoStartAlarm();
        this.broadcastStateSync();
      }

      await this.persist();
    }

    try {
      ws.close(1000, 'Left room');
    } catch {}
  }

  private isDuelRoom(): boolean {
    return this.room?.mode === 'duel' || this.room?.mode === 'quick_match';
  }

  /**
   * 1v1 maçta oyuncu çarpıya bastı. Rakibe anında bildirilir: sorular başlamadan
   * çıkıldıysa maç iptal edilir, maç sürerken çıkıldıysa kalan oyuncu kazanır.
   * Bitmemiş maçı terk eden kayıtlı oyuncuya altın cezası uygulanır.
   */
  private async handleDuelLeave(ws: WebSocket, player: Player): Promise<void> {
    if (!this.room) return;
    const statusBefore = this.room.status;
    delete this.room.players[player.id];
    delete this.room.scores[player.id];

    if (statusBefore !== 'game_over') {
      this.broadcast(SOCKET_EVENTS.PLAYER_DISCONNECTED, {
        playerId: player.id,
        username: player.username,
        isLeaving: true,
      }, player.id);

      if (statusBefore === 'lobby' || statusBefore === 'countdown') {
        await this.cancelDuelBeforeStart([player], 'left', player.id);
      } else {
        this.broadcast(SOCKET_EVENTS.OPPONENT_LEFT, {
          roomCode: this.room.code,
          playerId: player.id,
          displayName: player.displayName || player.username,
          phase: 'in_game',
          reason: 'left',
        }, player.id);
        const remaining = Object.values(this.room.players);
        if (remaining.filter((p) => p.isConnected).length === 0) {
          this.room.status = 'game_over';
          await this.clearGameAlarms();
          await this.persist();
        } else if (remaining.length <= 1) {
          await this.finishGame();
        } else {
          await this.persist();
          this.broadcastStateSync();
        }
      }
      if (!player.isBot && !isGuestIdentity(player.id)) await this.sendQuitPenalty(ws, player.id);
    } else {
      await this.persist();
    }

    try {
      ws.close(1000, 'Left room');
    } catch {}
  }

  /** Maç başlamadan bir oyuncu çıktı veya hiç bağlanmadı: kalanlara bildir, odayı kapat. */
  private async cancelDuelBeforeStart(left: Player[], reason: 'left' | 'no_show', excludePlayerId?: string): Promise<void> {
    if (!this.room) return;
    this.room.status = 'game_over';
    await this.clearGameAlarms();
    await this.persist();
    for (const p of left) {
      this.broadcast(SOCKET_EVENTS.OPPONENT_LEFT, {
        roomCode: this.room.code,
        playerId: p.id,
        displayName: p.displayName || p.username,
        phase: 'before_start',
        reason,
      }, excludePlayerId);
    }
    this.broadcastStateSync();
  }

  private async sendQuitPenalty(ws: WebSocket, playerId: string): Promise<void> {
    if (!this.room || !this.matchId) return;
    const result = await this.apiService.applyQuitPenalty(this.room.code, this.matchId, playerId);
    if (!result?.applied) return;
    try {
      ws.send(encodeWsMessage(SOCKET_EVENTS.QUIT_PENALTY, {
        roomCode: this.room.code,
        amount: result.amount,
        ...(typeof result.balance === 'number' ? { balance: result.balance } : {}),
      }));
    } catch {}
  }

  private async handleToggleReady(playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room || this.room.status !== 'lobby') return;
    const player = this.room.players[playerId];
    if (!player) return;

    player.isReady = !player.isReady;
    await this.syncAutoStartAlarm();
    await this.persist();
    this.broadcastStateSync();
  }

  private async handleStartGame(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room) return;

    if (this.room.hostId !== playerId) {
      ws.send(createWsError('Yalnızca oda kurucusu oyunu başlatabilir', 'FORBIDDEN', envelope.requestId));
      return;
    }

    if (this.room.status !== 'lobby') {
      ws.send(createWsError('Oyun zaten başladı', 'INVALID_STATE', envelope.requestId));
      return;
    }

    // Özel odada oyuna başlarken bot varsa uçur (yalnızca gerçek katılımcılar kalır)
    await this.pruneBotsInCustomRoom();
    const blocked = this.roomStartBlockReason();
    if (blocked) {
      ws.send(createWsError(blocked, 'NOT_READY', envelope.requestId));
      return;
    }
    await this.launchGame(ws, envelope);
  }

  /**
   * Oda yapılandırmasıyla yeni bir oturum başlatır: soruları oda ayarlarına göre
   * yükler, süreyi oda ayarına sabitler ve geri sayımı başlatır. Hem ilk başlatma
   * hem de "Tekrar Oyna" aynı yolu kullanır; böylece 3 kişilik oda yeniden
   * başlarken oyuncu sayısı, kategori ve süre ayarları korunur.
   */
  private async launchGame(ws: WebSocket | null, envelope?: WsMessage): Promise<void> {
    if (!this.room) return;

    const planned = Math.min(40, Math.max(1, Math.trunc(this.room.totalRounds || 5)));
    const fetched = await this.apiService.fetchRoomQuestions(
      this.room.category,
      this.room.difficulty,
      planned + (this.room.mode === 'friends_private' ? Math.min(planned, 50 - planned) : 0),
      this.room.subCategory
    );

    if (fetched.length === 0) {
      if (ws && envelope) ws.send(createWsError('Sorular yüklenemedi, lütfen tekrar deneyin', 'QUESTIONS_ERROR', envelope.requestId));
      return;
    }

    let unique = fetched;
    if (this.room.noRepeatQuestions !== false) {
      const seenIds = new Set<string>();
      const seenTexts = new Set<string>();
      unique = fetched.filter((question) => {
        const textKey = question.text.trim().toLocaleLowerCase('tr-TR');
        if (seenIds.has(question.id) || seenTexts.has(textKey)) return false;
        seenIds.add(question.id);
        seenTexts.add(textKey);
        return true;
      });
    }
    this.questions = this.applyRoomQuestionTiming(unique);
    this.room.totalRounds = Math.min(planned, this.questions.length);
    this.room.currentRound = 0;
    this.room.status = 'countdown';

    const countdownSec = this.env.COUNTDOWN_DURATION_SEC || 3;

    await this.persist();
    await this.ctx.storage.put('questions', this.questions);

    // Broadcast countdown start to all clients
    this.broadcast(SOCKET_EVENTS.ROOM_STATE_SYNC, { room: this.getSanitizedRoom() });
    this.broadcast(SOCKET_EVENTS.COUNTDOWN_TICK, { secondsRemaining: countdownSec });

    // Set alarm for when countdown finishes
    await this.scheduleAlarm('countdown', countdownSec * 1000);
  }

  /**
   * Özel odalarda seçilen "soru süresi" gerçekten uygulanır. Önceden sorunun
   * kendi timeLimitSec değeri oda ayarını eziyordu; bu yüzden 20sn seçilse bile
   * oyun 15sn'lik sorularla oynanıyordu. Düello/hızlı maçta soru süresi korunur.
   */
  private applyRoomQuestionTiming(questions: Question[]): Question[] {
    if (!this.room || this.isDuelRoom()) return questions;
    const sec = Math.min(180, Math.max(5, Math.trunc(Number(this.room.questionTimeSec) || 15)));
    return questions.map((q) => ({ ...q, timeLimitSec: sec }));
  }

  private async handleKickPlayer(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room) return;
    if (this.room.hostId !== playerId) {
      ws.send(createWsError('Yalnızca oda kurucusu oyuncu atabilir', 'FORBIDDEN', envelope.requestId));
      return;
    }
    const targetPlayerId = String(envelope.payload?.targetPlayerId || '');
    if (!targetPlayerId || targetPlayerId === playerId) {
      ws.send(createWsError('Geçersiz oyuncu seçimi', 'BAD_REQUEST', envelope.requestId));
      return;
    }
    delete this.room.players[targetPlayerId];
    delete this.room.scores[targetPlayerId];
    await this.syncAutoStartAlarm();
    await this.persist();
    this.broadcastStateSync();
  }

  /**
   * Oda sahibi bir oyuncunun lobi sohbetini/hazır mesajlarını susturabilir.
   * Yetki sunucuda doğrulanır; istemcide düğmenin gizlenmesi yeterli değildir.
   */
  private async handleMutePlayer(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room) return;
    if (this.room.hostId !== playerId) {
      ws.send(createWsError('Yalnızca oda kurucusu oyuncuları susturabilir', 'FORBIDDEN', envelope.requestId));
      return;
    }
    const targetPlayerId = String(envelope.payload?.targetPlayerId || '');
    if (!targetPlayerId || targetPlayerId === playerId || !this.room.players[targetPlayerId]) {
      ws.send(createWsError('Geçersiz oyuncu seçimi', 'BAD_REQUEST', envelope.requestId));
      return;
    }
    const muted = envelope.payload?.muted !== false;
    const mutedIds = new Set(this.room.mutedPlayerIds || []);
    if (muted) mutedIds.add(targetPlayerId);
    else mutedIds.delete(targetPlayerId);
    this.room.mutedPlayerIds = [...mutedIds];
    await this.persist();
    this.broadcastStateSync();
  }

  private async handleUpdateRoomSettings(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room) return;
    if (this.room.hostId !== playerId) {
      ws.send(createWsError('Yalnızca oda kurucusu ayarları değiştirebilir', 'FORBIDDEN', envelope.requestId));
      return;
    }
    if (this.room.status !== 'lobby') {
      ws.send(createWsError('Oyun devam ederken ayar değiştirilemez', 'INVALID_STATE', envelope.requestId));
      return;
    }
    const patch = envelope.payload?.settings || {};
    const result = coerceCustomRoomSettings(patch, {
      maxPlayers: this.room.maxPlayers,
      minPlayers: this.room.minPlayers,
      totalRounds: this.room.totalRounds,
      questionTimeSec: this.room.questionTimeSec,
      difficulty: this.room.difficulty,
      penaltyForWrong: this.room.penaltyForWrong,
      wrongPenaltyPoints: this.room.wrongPenaltyPoints,
      readyRequired: this.room.readyRequired,
      autoStartSec: this.room.autoStartSec,
      streakBonus: this.room.streakBonus,
      lastRoundDouble: this.room.lastRoundDouble,
      tieBreaker: this.room.tieBreaker,
      noRepeatQuestions: this.room.noRepeatQuestions,
      categories: this.room.categories,
      subCategory: this.room.subCategory,
      mixedCategories: this.room.mixedCategories,
    });
    if (result.error) {
      ws.send(createWsError(result.error, 'BAD_REQUEST', envelope.requestId));
      return;
    }
    const rules = result.settings;
    const connectedCount = Object.values(this.room.players).filter((p) => p.isConnected).length;
    if (rules.maxPlayers < connectedCount) {
      ws.send(createWsError('Maksimum oyuncu sayısı odadaki oyunculardan az olamaz', 'BAD_REQUEST', envelope.requestId));
      return;
    }

    this.room.maxPlayers = rules.maxPlayers;
    this.room.minPlayers = rules.minPlayers;
    this.room.totalRounds = rules.totalRounds;
    this.room.questionTimeSec = rules.questionTimeSec;
    this.room.difficulty = rules.difficulty as DifficultyLevel;
    this.room.penaltyForWrong = rules.penaltyForWrong ?? false;
    this.room.wrongPenaltyPoints = rules.wrongPenaltyPoints ?? 50;
    this.room.readyRequired = rules.readyRequired ?? false;
    this.room.autoStartSec = rules.autoStartSec ?? 0;
    this.room.streakBonus = rules.streakBonus !== false;
    this.room.lastRoundDouble = rules.lastRoundDouble === true;
    this.room.tieBreaker = rules.tieBreaker ?? 'response_time';
    this.room.noRepeatQuestions = rules.noRepeatQuestions !== false;
    if (typeof patch.category === 'string' && patch.category.length <= 40) {
      this.room.category = patch.category as CategoryId;
    }
    if (patch.subCategory !== undefined) {
      this.room.subCategory = patch.subCategory ? String(patch.subCategory).slice(0, 64) : undefined;
    }
    if (Array.isArray(patch.categories) && patch.categories.length > 0) {
      this.room.categories = rules.categories;
    }
    if (patch.mixedCategories !== undefined) this.room.mixedCategories = !!patch.mixedCategories;
    await this.syncAutoStartAlarm();
    await this.persist();
    this.broadcastStateSync();
  }

  /**
   * Bitmiş bir odada aynı yapılandırmayla yeni bir oturum başlatır.
   *
   * Oda ayarları (mod, kategori/karışık kategori, zorluk, oyuncu sayısı, soru
   * sayısı, süre, ceza, şifre) ve oda sahibi KORUNUR; yalnızca oyun ilerlemesi
   * (puanlar, cevaplar, seriler, joker durumları) sıfırlanır. Böylece 3 kişilik
   * özel oda "Tekrar Oyna"da 1v1'e dönüşmez. Eski sorular ve zamanlayıcılar
   * temizlenir; yeni oturum kimliği üretilir.
   */
  private async handleReplayGame(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room) return;
    if (this.room.hostId !== playerId) {
      ws.send(createWsError('Yalnızca oda kurucusu oyunu yeniden başlatabilir', 'FORBIDDEN', envelope.requestId));
      return;
    }
    if (this.room.status !== 'game_over') {
      ws.send(createWsError('Yalnızca biten oyun yeniden başlatılabilir', 'INVALID_STATE', envelope.requestId));
      return;
    }

    const room = this.room;
    room.status = 'lobby';
    room.currentRound = 0;
    room.currentQuestion = undefined;
    room.roundStartedAt = 0;
    room.scores = {};

    for (const player of Object.values(room.players)) {
      player.score = 0;
      player.currentStreak = 0;
      player.hasAnsweredCurrentRound = false;
      player.totalResponseTimeMs = 0;
      player.correctAnswersCount = 0;
      player.isReady = true;
      player.lastAnswerTimeMs = undefined;
      player.lastSelectedOptionId = undefined;
      player.lastAnswerIsCorrect = undefined;
      player.lastPointsAwarded = undefined;
      player.lastSpeedBonus = undefined;
      player.jokerRound = undefined;
      player.jokerSupportNext = undefined;
      player.jokerGoldEarned = undefined;
      player.rewardStarted = undefined;
      player.rewardAnswers = undefined;
      room.scores[player.id] = 0;
    }

    // Eski oturumun soruları ve zamanlayıcıları yeni oyuna sızmasın.
    this.questions = [];
    this.pendingJokers.clear();
    await this.clearGameAlarms();
    await this.ctx.storage.delete('questions');
    this.matchId = crypto.randomUUID();
    await this.ctx.storage.put('matchId', this.matchId);

    await this.persist();
    this.broadcastStateSync();

    // "Tekrar Oyna" oyunu doğrudan yeniden başlatır; oda sahibinin ayrıca
    // "Başlat" demesi gerekmez. Yeterli oyuncu yoksa lobide beklenir.
    const activePlayers = Object.values(this.room.players).filter((p) => p.isConnected && !p.isBot);
    if (this.room.hostId === playerId && activePlayers.length >= Math.max(2, this.room.minPlayers ?? 2) && !this.roomStartBlockReason()) {
      await this.launchGame(ws, envelope);
    }
  }

  /** Lobide oyunu başlatmayı engelleyen yapılandırma/kurul koşulunu döndürür. */
  private roomStartBlockReason(): string | null {
    if (!this.room) return 'Oda bulunamadı';
    const connected = Object.values(this.room.players).filter((p) => p.isConnected && !p.isBot);
    const minimum = Math.max(2, this.room.minPlayers ?? 2);
    if (connected.length < minimum) {
      return `Oyunu başlatmak için en az ${minimum} oyuncu bağlı olmalı`;
    }
    if (this.room.readyRequired) {
      const notReady = connected.filter((p) => !p.isReady);
      if (notReady.length > 0) return 'Tüm oyuncular hazır olduğunda oyun başlatılabilir';
    }
    return null;
  }

  /**
   * Otomatik başlatma açıksa ve lobi koşulları sağlanıyorsa tek seferlik alarm
   * kurar. Hazır zorunluluğu veya asgari oyuncu sayısı bozulursa alarmı kaldırır.
   */
  private async syncAutoStartAlarm(): Promise<void> {
    if (!this.room) return;
    const shouldRun = this.room.status === 'lobby' && !this.isDuelRoom() && (this.room.autoStartSec ?? 0) > 0;
    const blocked = shouldRun ? this.roomStartBlockReason() : 'disabled';
    if (!shouldRun || blocked) {
      if (this.alarmContext?.type === 'lobby_autostart') {
        this.alarmContext = null;
        await this.ctx.storage.delete('alarmContext');
        await this.ctx.storage.deleteAlarm();
      }
      return;
    }
    const seconds = Math.min(300, Math.max(5, Math.trunc(this.room.autoStartSec ?? 0)));
    await this.scheduleAlarm('lobby_autostart', seconds * 1000);
  }

  private async beginQuestionRound(roundNum: number): Promise<void> {
    if (!this.room || roundNum > this.room.totalRounds || !this.questions[roundNum - 1]) {
      await this.finishGame();
      return;
    }

    this.room.currentRound = roundNum;
    const question = this.questions[roundNum - 1];
    this.room.currentQuestion = question;
    this.room.status = 'question_active';
    this.room.roundStartedAt = Date.now();

    // Reset round states
    Object.values(this.room.players).forEach((p) => {
      if (roundNum === 1) {
        p.rewardStarted = p.isConnected && !p.isBot;
        p.rewardAnswers = 0;
        p.jokerGoldEarned = false;
      }
      p.jokerRound = undefined;
      if (p.jokerSupportNext) {
        p.jokerSupportNext = false;
        const cut = resolveJokerEffect('joker_eliminate', question);
        const initial = resolveJokerEffect('joker_initial', question);
        if (cut || initial) p.jokerRound = { effect: { eliminated: cut?.eliminated ?? [],
          hint: ['Sihirli Destek', initial?.hint, cut ? 'Bir yanlış şık elendi' : undefined].filter(Boolean).join(' · ') } };
      }
      p.hasAnsweredCurrentRound = false;
      p.lastAnswerTimeMs = 0;
      p.lastSelectedOptionId = undefined;
      p.lastAnswerIsCorrect = undefined;
      p.lastPointsAwarded = 0;
      p.lastSpeedBonus = 0;
    });

    await this.persist();

    for (const socket of this.ctx.getWebSockets()) this.sendPrivateQuestion(socket);

    // Set round timeout alarm
    const questionSec = question.timeLimitSec || this.room.questionTimeSec || 15;
    await this.scheduleAlarm('round_end', this.room.roundStartedAt + questionSec * 1000 - Date.now(), { roundNumber: roundNum });

    // Schedule realistic bot answers for any bot in the room
    Object.values(this.room.players).forEach((p) => {
      if (p.isBot || p.id.startsWith('bot_')) {
        this.scheduleBotAnswer(p.id, question, roundNum);
      }
    });
  }

  private async handleSubmitAnswer(ws: WebSocket, playerId: string, envelope: WsMessage): Promise<void> {
    if (!this.room || this.room.status !== 'question_active' || !this.room.currentQuestion) {
      ws.send(createWsError('Soru aktif değil veya süre doldu', 'ROUND_INACTIVE', envelope.requestId));
      return;
    }

    if (envelope.payload?.roundNumber !== undefined && envelope.payload.roundNumber !== this.room.currentRound) {
      ws.send(createWsError('Bu soru artık aktif değil', 'ROUND_INACTIVE', envelope.requestId));
      return;
    }

    const player = this.room.players[playerId];
    if (!player) {
      ws.send(createWsError('Oyuncu bulunamadı', 'NOT_FOUND', envelope.requestId));
      return;
    }

    if (player.hasAnsweredCurrentRound) {
      ws.send(createWsError('Bu soruya zaten yanıt verdiniz', 'ALREADY_ANSWERED', envelope.requestId));
      return;
    }

    const selectedOptionId = String(envelope.payload?.selectedOptionId || '');
    const question = player.jokerRound?.question ?? this.room.currentQuestion;
    if ((player.jokerRound?.question || typeof envelope.payload?.questionId === 'string') &&
        envelope.payload?.questionId !== question.id) {
      this.sendPrivateQuestion(ws);
      ws.send(createWsError('Soru değişti. Yeni soruya cevap ver.', 'STALE_QUESTION', envelope.requestId));
      return;
    }
    if (!question.options.some(option => option.id === selectedOptionId)) {
      ws.send(createWsError('Cevap şıkkı zorunludur', 'BAD_REQUEST', envelope.requestId));
      return;
    }

    const now = Date.now();
    const roundStartedAt = this.room.roundStartedAt || now;
    const pausedMs = (player.jokerRound?.pausedMs ?? 0) - Math.max(0, (player.jokerRound?.pauseUntil ?? 0) - now);
    const elapsedMs = Math.max(0, now - roundStartedAt - Math.max(0, pausedMs));
    const answerRoom = this.room;
    const answerRound = answerRoom.currentRound;
    const pendingKey = `${playerId}:${roundStartedAt}:${answerRound}`;
    const rejectWhilePending = () => {
      if (!this.pendingJokers.has(pendingKey)) return false;
      ws.send(createWsError('Joker işleniyor. Cevabını tekrar seç.', 'JOKER_PENDING', envelope.requestId));
      return true;
    };
    if (rejectWhilePending()) return;
    const runtime = player.jokerRound;
    const effect = runtime?.effect;
    if (effect?.eliminated.includes(selectedOptionId)) {
      ws.send(createWsError('Bu şık elendi.', 'OPTION_ELIMINATED', envelope.requestId));
      return;
    }

    // Expiration check with 600ms grace for network latency
    if (now > this.playerDeadline(answerRoom, player) + 600) {
      player.hasAnsweredCurrentRound = true;
      ws.send(createWsError('Soru süresi doldu', 'TIME_EXPIRED', envelope.requestId));
      return;
    }

    if (runtime?.frozen && now < (runtime.pauseUntil ?? 0)) {
      ws.send(encodeWsMessage(SOCKET_EVENTS.JOKER_RETRY, { roundNumber: answerRound, hint: 'Sayacın donduruldu; süre açılınca cevaplayabilirsin.' }));
      return;
    }
    if (runtime && !runtime.tried && (effect?.action === 'probe' ||
      (effect?.action === 'retry' && selectedOptionId !== question.correctOptionId))) {
      runtime.tried = true;
      const hint = effect.action === 'probe'
        ? (selectedOptionId === question.correctOptionId ? 'Tahmin doğru. Cevabını şimdi seç.' : 'Tahmin yanlış. Cevabını şimdi seç.')
        : 'İlk cevap yanlış. Bir kez daha dene.';
      runtime.effect = { ...effect, hint };
      await this.persist();
      ws.send(encodeWsMessage(SOCKET_EVENTS.JOKER_RETRY, { roundNumber: answerRound, hint }));
      return;
    }
    await this.processPlayerAnswer(playerId, selectedOptionId, elapsedMs, effect?.modifier);
  }

  private getJokerTactics(room: GameRoom): JokerTactics | undefined {
    if (room.mode !== 'friends_private' && !(room.mode === 'duel' &&
      (room.code.startsWith('DUEL-') || Object.values(room.players).some(player => player.isBot)))) return undefined;
    return 'friendly';
  }

  private baseRoundDeadline(room: GameRoom): number {
    return (room.roundStartedAt ?? Date.now()) + (room.currentQuestion?.timeLimitSec || room.questionTimeSec || 15) * 1000;
  }

  private playerDeadline(room: GameRoom, player: Player): number {
    return this.baseRoundDeadline(room) + (player.jokerRound?.extensionMs ?? 0);
  }

  private freezeTarget(room: GameRoom, player: Player): Player | undefined {
    const players = Object.values(room.players);
    if (players.length !== 2) return undefined;
    return players.find(p => p.id !== player.id && !p.hasAnsweredCurrentRound && (p.isConnected || p.isBot) &&
      !p.jokerRound?.frozen && this.playerDeadline(room, p) > Date.now());
  }

  private reserveQuestion(room: GameRoom): Question | undefined {
    const reserve = this.questions[room.totalRounds + room.currentRound - 1];
    return reserve?.id !== room.currentQuestion?.id ? reserve : undefined;
  }

  private jokerCapabilities(room: GameRoom, player: Player): ClientQuestion['jokerCapabilities'] {
    if (!this.getJokerTactics(room)) return undefined;
    return { replacement: !!this.reserveQuestion(room), freeze: !!this.freezeTarget(room, player),
      shield: room.mode === 'friends_private' && room.penaltyForWrong && player.score > 0,
      gold: !player.jokerGoldEarned, nextRound: room.currentRound < room.totalRounds };
  }

  private audienceRequest(questionId: string, votes?: { optionId: string; count: number }[]): Promise<Response> {
    const id = this.env.GAME_ROOMS.idFromName(`audience:${questionId}`);
    return this.env.GAME_ROOMS.get(id).fetch('https://internal/joker-audience', {
      method: votes ? 'POST' : 'GET',
      headers: { 'x-internal-secret': this.env.INTERNAL_API_SECRET ?? '', 'Content-Type': 'application/json' },
      ...(votes ? { body: JSON.stringify(votes) } : {}),
    });
  }

  private async refreshRoundAlarm(room: GameRoom): Promise<void> {
    if (this.room !== room || room.status !== 'question_active') return;
    const waiting = Object.values(room.players).filter(p => !p.hasAnsweredCurrentRound);
    const deadline = waiting.length ? Math.max(...waiting.map(p => this.playerDeadline(room, p))) : Date.now() + 450;
    await this.scheduleAlarm('round_end', deadline - Date.now(), { roundNumber: room.currentRound });
  }

  private async handleUseJoker(ws: WebSocket, attachment: WsAttachment, envelope: WsMessage): Promise<void> {
    const { playerId, canSpendJokers } = attachment;
    const room = this.room;
    const question = room?.currentQuestion;
    const roundNumber = room?.currentRound;
    const startedAt = room?.roundStartedAt;
    const player = room?.players[playerId];
    const deadline = room && player ? this.playerDeadline(room, player) : 0;
    const { jokerId } = envelope.payload ?? {};
    const requestedAt = Date.now();
    const fail = (message: string) => ws.send(createWsError(message, 'JOKER_UNAVAILABLE', envelope.requestId));
    if (!canSpendJokers || !this.env.INTERNAL_API_SECRET || !room || !supportsLiveJokers(room.mode) ||
        room.status !== 'question_active' || !question || !startedAt || !roundNumber ||
        envelope.payload?.startedAt !== startedAt || envelope.payload?.roundNumber !== roundNumber ||
        envelope.payload?.questionId !== question.id || !isJokerId(jokerId) ||
        !player || player.isBot || player.hasAnsweredCurrentRound || requestedAt >= deadline ||
        (player.jokerRound?.frozen && Date.now() < (player.jokerRound.pauseUntil ?? 0))) {
      fail('Bu soruda joker kullanılamıyor.');
      return;
    }
    const pendingKey = `${playerId}:${startedAt}:${roundNumber}`;
    if (this.pendingJokers.has(pendingKey)) { fail('Joker isteği işleniyor.'); return; }
    this.pendingJokers.add(pendingKey);
    try {
      if (player.jokerRound?.effect) {
        ws.send(encodeWsMessage(SOCKET_EVENTS.JOKER_RESULT, player.jokerRound.effect, envelope.requestId)); return;
      }
      const tactics = this.getJokerTactics(room);
      const capabilities = this.jokerCapabilities(room, player);
      if (!canUseJoker(jokerId, question.options, { live: true, tactics, capabilities, lightningAvailable: requestedAt - startedAt < LIGHTNING_WINDOW_MS })) {
        fail('Bu joker bu soruya veya maç türüne uygun değil.'); return;
      }
      const target = jokerId === 'joker_freeze' ? this.freezeTarget(room, player) : undefined;
      const targetKey = target ? `${target.id}:${startedAt}:${roundNumber}` : undefined;
      if (targetKey && this.pendingJokers.has(targetKey)) { fail('Rakip cevap veriyor, tekrar dene.'); return; }
      if (targetKey) this.pendingJokers.add(targetKey);
      try {
        let votes: Record<string, number> | undefined;
        if (jokerId === 'joker_audience') {
          const response = await this.audienceRequest(question.id);
          if (!response.ok) { fail('Halk Desteği şu anda alınamadı.'); return; }
          votes = await response.json();
          if (!resolveJokerEffect(jokerId, question, undefined, { live: true, tactics, capabilities, votes })) {
            fail('Bu soru için henüz yeterli oyuncu oyu yok.'); return;
          }
        }
        if (room.players[playerId] !== player || (target && room.players[target.id] !== target)) {
          fail('Oyuncu artık bu odada değil.'); return;
        }
        const effect = await this.apiService.useRoomJoker(
          { userId: playerId, roomCode: room.code, roundNumber, startedAt, requestedAt, deadline, jokerId, tactics,
            ...(capabilities ? { capabilities } : {}), ...(votes ? { votes } : {}) }, question,
        );
        if (this.room !== room || room.currentRound !== roundNumber || room.roundStartedAt !== startedAt || room.status !== 'question_active') {
          fail('Tur tamamlandı.'); return;
        }
        // Only a successful, first use gets latency credit. It changes the
        // player's own clock, not anyone else's, and does not affect scoring.
        const runtime = player.jokerRound ??= {};
        const serviceWait = Math.min(2000, Math.max(0, Date.now() - requestedAt));
        runtime.extensionMs = (runtime.extensionMs ?? 0) + serviceWait;
        runtime.pausedMs = (runtime.pausedMs ?? 0) + serviceWait;
        await this.applyRoomJoker(room, player, effect, target);
        this.pendingJokers.delete(pendingKey);
        for (const socket of this.ctx.getWebSockets(`player:${playerId}`)) {
          if (serviceWait || effect.action === 'replace' || effect.action === 'pause' || effect.action === 'extra_time' || effect.action === 'skip') {
            this.sendPrivateQuestion(socket);
          }
        }
        ws.send(encodeWsMessage(SOCKET_EVENTS.JOKER_RESULT, effect, envelope.requestId));
        if (serviceWait || effect.action === 'pause' || effect.action === 'extra_time' || effect.action === 'freeze' || effect.action === 'skip') {
          await this.refreshRoundAlarm(room).catch(() => console.warn('Joker applied but round alarm could not be refreshed.'));
        }
      } finally {
        if (targetKey) this.pendingJokers.delete(targetKey);
      }
    } catch (error) {
      fail(error instanceof Error && error.message.length <= 120 ? error.message : 'Joker şu anda kullanılamadı.');
    } finally {
      this.pendingJokers.delete(pendingKey);
    }
  }

  private async applyRoomJoker(room: GameRoom, player: Player, effect: JokerEffect, target?: Player): Promise<void> {
    const runtime = player.jokerRound ??= {};
    runtime.effect = effect;
    switch (effect.action) {
      case 'support':
        player.jokerSupportNext = true;
        break;
      case 'replace': {
        const reserve = this.reserveQuestion(room);
        if (reserve) runtime.question = { ...reserve, timeLimitSec: (this.baseRoundDeadline(room) - (room.roundStartedAt ?? Date.now())) / 1000 };
        break;
      }
      case 'skip':
        runtime.skipped = true;
        player.hasAnsweredCurrentRound = true;
        break;
      case 'pause':
      case 'extra_time': {
        const pause = effect.action === 'pause';
        const extension = pause ? 5000 : 15000;
        runtime.extensionMs = (runtime.extensionMs ?? 0) + extension;
        if (pause) {
          runtime.pausedMs = (runtime.pausedMs ?? 0) + extension;
          runtime.pauseUntil = Date.now() + extension;
        }
        break;
      }
      case 'freeze':
        if (target) {
          const clock = target.jokerRound ??= {};
          const now = Date.now();
          const extension = Math.max(0, now + 15000 - Math.max(clock.pauseUntil ?? 0, now));
          clock.extensionMs = (clock.extensionMs ?? 0) + extension;
          clock.pausedMs = (clock.pausedMs ?? 0) + extension;
          clock.pauseUntil = now + 15000;
          clock.frozen = true;
        }
        break;
    }
    // Joker changes are private round state; room visibility and directory
    // metadata have not changed and do not need a second write.
    await this.ctx.storage.put('room', room);
    if (effect.action === 'freeze' && target) {
      for (const socket of this.ctx.getWebSockets(`player:${target.id}`)) this.sendPrivateQuestion(socket);
    }
    if (effect.action === 'skip') this.broadcast(SOCKET_EVENTS.PLAYER_ANSWERED, { playerId: player.id });
  }

  private async processPlayerAnswer(
    playerId: string,
    selectedOptionId: string,
    elapsedMs: number,
    modifier?: JokerEffect['modifier'],
  ): Promise<void> {
    if (!this.room || this.room.status !== 'question_active' || !this.room.currentQuestion) return;
    const player = this.room.players[playerId];
    if (!player || player.hasAnsweredCurrentRound) return;
    const roundNumber = this.room.currentRound;

    const score = applyPlayerRoundAnswer(this.room, playerId, selectedOptionId, elapsedMs, modifier,
      { question: player.jokerRound?.question, shield: player.jokerRound?.effect?.action === 'shield' });
    if (score.isCorrect && player.jokerRound?.effect?.action === 'gold') player.jokerGoldEarned = true;

    await this.persist();
    if (this.room.status !== 'question_active' || this.room.currentRound !== roundNumber) return;

    // Broadcast that player answered (without revealing correctness)
    this.broadcast(SOCKET_EVENTS.PLAYER_ANSWERED, { playerId, streak: player.currentStreak });

    // Check if ALL participants in the room have answered
    const allParticipants = Object.values(this.room.players);
    const allAnswered =
      allParticipants.length > 0 &&
      allParticipants.every((p) => p.hasAnsweredCurrentRound);

    if (allAnswered) {
      // Early trigger for round end ONLY when EVERY player has answered
      await this.scheduleAlarm('round_end', 450, { roundNumber });
    }
  }

  private scheduleBotAnswer(botId: string, question: Question, roundNum: number): void {
    const minThink = 2200;
    const maxThink = 5500;
    const thinkTimeMs = Math.floor(minThink + Math.random() * (maxThink - minThink));

    const accuracy = this.room?.difficulty === 'easy' ? 0.85 : this.room?.difficulty === 'hard' ? 0.55 : 0.72;
    const isCorrect = Math.random() < accuracy;
    let selectedOptionId = question.correctOptionId;
    if (!isCorrect) {
      const wrongOptions = question.options.filter((o) => o.id !== question.correctOptionId);
      if (wrongOptions.length > 0) {
        selectedOptionId = wrongOptions[Math.floor(Math.random() * wrongOptions.length)].id;
      }
    }

    const submit = async () => {
      if (
        this.room &&
        this.room.status === 'question_active' &&
        this.room.currentRound === roundNum &&
        this.room.players[botId] &&
        !this.room.players[botId].hasAnsweredCurrentRound
      ) {
        const bot = this.room.players[botId];
        const freezeUntil = bot.jokerRound?.pauseUntil ?? 0;
        const key = `${botId}:${this.room.roundStartedAt}:${roundNum}`;
        if (this.pendingJokers.has(key) || freezeUntil > Date.now()) {
          setTimeout(submit, Math.max(100, freezeUntil - Date.now()));
          return;
        }
        await this.processPlayerAnswer(botId, selectedOptionId, thinkTimeMs);
      }
    };
    setTimeout(submit, thinkTimeMs);
  }

  private async autoStartDuel(): Promise<void> {
    if (!this.room || this.room.status !== 'lobby') return;

    if (!this.questions || this.questions.length === 0) {
      const planned = Math.min(40, Math.max(1, Math.trunc(this.room.totalRounds || 5)));
      const questions = await this.apiService.fetchRoomQuestions(
        this.room.category,
        this.room.difficulty,
        planned + (this.getJokerTactics(this.room) ? Math.min(planned, 50 - planned) : 0),
        this.room.subCategory
      );
      this.questions = questions;
      this.room.totalRounds = Math.min(planned, this.questions.length);
      await this.ctx.storage.put('questions', this.questions);
    }

    this.room.status = 'countdown';
    this.room.currentRound = 0;
    const countdownSec = 3;

    await this.persist();
    this.broadcastStateSync();
    this.broadcast(SOCKET_EVENTS.COUNTDOWN_TICK, { secondsRemaining: countdownSec });

    await this.scheduleAlarm('countdown', countdownSec * 1000);
  }

  private async endCurrentRound(): Promise<void> {
    if (!this.room || this.room.status !== 'question_active' || !this.room.currentQuestion) return;
    const room = this.room;
    const roundToken = `:${room.roundStartedAt}:${room.currentRound}`;
    if ([...this.pendingJokers].some(key => key.endsWith(roundToken))) {
      await this.scheduleAlarm('round_end', 250, { roundNumber: room.currentRound });
      return;
    }

    const roundResult = evaluateRoundResult(this.room);

    await this.persist();

    // Broadcast updated room state (correctAnswersCount & scores) and round results
    this.broadcastStateSync();
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as WsAttachment | null;
      const alternate = attachment ? room.players[attachment.playerId]?.jokerRound?.question : undefined;
      try {
        socket.send(encodeWsMessage(SOCKET_EVENTS.ROUND_RESULT, alternate
          ? { ...roundResult, correctOptionId: alternate.correctOptionId, explanation: alternate.explanation || '' }
          : roundResult));
      } catch {}
    }
    const audience = new Map<string, Map<string, number>>();
    for (const player of Object.values(room.players)) {
      const question = player.jokerRound?.question ?? room.currentQuestion;
      const optionId = player.lastSelectedOptionId;
      if (!question || !optionId || !this.verifiedPlayers.has(player.id) || player.isBot ||
          !question.options.some(option => option.id === optionId)) continue;
      const votes = audience.get(question.id) ?? new Map<string, number>();
      votes.set(optionId, (votes.get(optionId) ?? 0) + 1);
      audience.set(question.id, votes);
    }
    if (this.env.INTERNAL_API_SECRET && this.env.GAME_ROOMS) {
      for (const [questionId, votes] of audience) this.ctx.waitUntil(this.audienceRequest(questionId,
        [...votes].map(([optionId, count]) => ({ optionId, count }))).catch(() => undefined));
    }

    // Schedule fast intermission alarm for seamless round progression
    const intermissionSec = this.env.ROUND_INTERMISSION_SEC ? Number(this.env.ROUND_INTERMISSION_SEC) : 1.5;
    await this.scheduleAlarm('intermission', intermissionSec * 1000);
  }

  private async finishGame(completedNormally = false): Promise<void> {
    if (!this.room || this.room.status === 'game_over') return;

    const rewardCompletedPlayerIds = rewardCompletionPlayers(this.room, completedNormally);
    const summary = buildFinalMatchSummary(this.room);
    const tracked = { ...summary, matchId: this.funnelMatchId ?? crypto.randomUUID(), verifiedPlayerIds: [...this.verifiedPlayers],
      category: this.room.category, funnelMatch: this.funnelMatchId !== null, rewardCompletedPlayerIds,
      goldHuntPlayerIds: rewardCompletedPlayerIds.filter(id => this.room?.players[id]?.jokerGoldEarned) };

    // Oyun durumu kalıcı olarak 'game_over' olur; aksi halde biten oda
    // 'question_active' gibi görünüp tekrar oynatma isteği reddedilebiliyordu.
    this.room.status = 'game_over';
    await this.persist();
    await this.clearGameAlarms();

    // Broadcast Game Over summary
    this.broadcast(SOCKET_EVENTS.GAME_OVER, summary);

    // Asynchronously submit match results to PostgreSQL backend
    this.ctx.waitUntil(this.apiService.submitMatchResults(tracked));
  }

  private handleSendEmote(playerId: string, envelope: WsMessage): void {
    const emote = envelope.payload?.emote;
    if (!this.room?.players?.[playerId] || !isLobbyReaction(emote)) return;
    this.broadcast(SOCKET_EVENTS.EMOTE_RECEIVED, {
      id: crypto.randomUUID(),
      playerId,
      emote,
      roomCode: this.room?.code,
    });
  }

  private handleLobbyChat(playerId: string, envelope: WsMessage): void {
    const text = envelope.payload?.text;
    const player = this.room?.players?.[playerId];
    if (!player || !isLobbyQuickMessage(text)) return;
    // Susturulan oyuncunun mesajları sunucuda engellenir.
    if ((this.room?.mutedPlayerIds || []).includes(playerId)) return;
    const payload = {
      id: crypto.randomUUID(),
      roomCode: this.room?.code,
      playerId,
      displayName: player.displayName,
      avatarUrl: player.avatarUrl,
      text,
      timestamp: Date.now(),
    };
    this.broadcast(SOCKET_EVENTS.LOBBY_MESSAGE, payload);
  }

  // --- Helper Methods ---

  /**
   * Özel odalar (friends_private / custom / team_battle) SADECE gerçek katılımcıları içerir.
   * İçine sızmış ya da eski kayıttan kalmış bir bot varsa tamamen çıkarılır.
   */
  private async pruneBotsInCustomRoom(): Promise<boolean> {
    if (!this.room) return false;
    if (this.room.mode === 'duel' || this.room.mode === 'quick_match') return false;
    const botIds = Object.values(this.room.players)
      .filter((p) => p.isBot || p.id.startsWith('bot_') || p.id.startsWith('rival_bot_'))
      .map((p) => p.id);
    if (botIds.length === 0) return false;
    for (const botId of botIds) {
      delete this.room.players[botId];
      delete this.room.scores[botId];
    }
    // Bot kaldırıldıktan sonra kimsenin kalıcı host haline gelmemesi gerçeği: host gerçeklere geçer
    if (!this.room.players[this.room.hostId]) {
      const firstHuman = Object.values(this.room.players).find((p) => !p.isBot);
      if (firstHuman) {
        this.room.hostId = firstHuman.id;
        firstHuman.isHost = true;
      }
    }
    await this.persist();
    this.broadcastStateSync();
    return true;
  }

  private calculateLeaderboard(): PlayerScoreSummary[] {
    if (!this.room) return [];
    return buildRoomLeaderboard(this.room);
  }

  private getClientQuestion(player?: Player): ClientQuestion | null {
    if (!this.room || !this.room.currentQuestion) return null;
    const runtime = player?.jokerRound;
    const q = runtime?.question ?? this.room.currentQuestion;
    const timeLimitSec = this.room.currentQuestion.timeLimitSec || this.room.questionTimeSec || 15;
    const deadline = player ? this.playerDeadline(this.room, player) : this.baseRoundDeadline(this.room);
    const pause = runtime?.pauseUntil && runtime.pauseUntil > Date.now() ? runtime.pauseUntil : undefined;
    return {
      id: q.id,
      categoryId: q.categoryId,
      difficulty: q.difficulty,
      text: q.text,
      options: q.options,
      roundNumber: this.room.currentRound,
      totalRounds: this.room.totalRounds,
      timeLimitSec,
      ...(this.env.INTERNAL_API_SECRET && supportsLiveJokers(this.room.mode) && this.room.roundStartedAt
        ? { jokerRoundStartedAt: this.room.roundStartedAt, jokerTactics: this.getJokerTactics(this.room),
          ...(player ? { jokerCapabilities: this.jokerCapabilities(this.room, player) } : {}) } : {}),
      ...(runtime ? { jokerDeadline: deadline, jokerPauseUntil: pause, jokerPauseRemainingMs: pause ? pause - Date.now() : undefined,
        jokerFrozen: !!pause && runtime.frozen,
        jokerEffect: runtime.effect, jokerSkipped: runtime.skipped } : {}),
      timeRemainingMs: Math.max(0, deadline - Date.now()),
      ...(q.subCategory ? { subCategory: q.subCategory } : {}),
    };
  }

  private async getQuestionForSocket(attachment: WsAttachment): Promise<ClientQuestion | null> {
    return this.getClientQuestion(this.room?.players[attachment.playerId]);
  }

  private sendPrivateQuestion(socket: WebSocket): void {
    try {
      const attachment = socket.deserializeAttachment() as WsAttachment | null;
      const player = attachment ? this.room?.players[attachment.playerId] : undefined;
      if (!player) return;
      const question = this.getClientQuestion(player);
      if (question) socket.send(encodeWsMessage(SOCKET_EVENTS.QUESTION_START, question));
    } catch {}
  }

  private getSanitizedRoom(): GameRoom {
    if (!this.room) throw new Error('Room not found');
    const clone: GameRoom = {
      ...this.room,
      hasPassword: Boolean(this.room.password),
      players: { ...this.room.players },
      scores: { ...this.room.scores },
    };
    delete clone.password;
    for (const [id, player] of Object.entries(clone.players)) {
      const { jokerRound, jokerGoldEarned, jokerSupportNext, rewardStarted, rewardAnswers, ...publicPlayer } = player;
      clone.players[id] = publicPlayer;
    }
    if (clone.currentQuestion && clone.status !== 'round_result' && clone.status !== 'game_over') {
      // Omit correctOptionId and explanation
      const { correctOptionId, explanation, ...safeQ } = clone.currentQuestion;
      clone.currentQuestion = safeQ as Question;
    }
    // Tur aktifken (herkes cevaplamadan önce) ara state_sync giderse, erken cevaplayan
    // oyuncunun ilerlemesini ve puanını tur sonuna (herkes işaretleyene) kadar gizle
    if (clone.status === 'question_active') {
      for (const [pid, p] of Object.entries(clone.players)) {
        if (p.hasAnsweredCurrentRound) {
          const preRoundScore = Math.max(0, (p.score || 0) - (p.lastPointsAwarded || 0));
          const preRoundCorrect = Math.max(
            0,
            (p.correctAnswersCount || 0) - (p.lastAnswerIsCorrect ? 1 : 0)
          );
          clone.players[pid] = {
            ...p,
            score: preRoundScore,
            correctAnswersCount: preRoundCorrect,
          };
          clone.scores[pid] = preRoundScore;
        }
      }
    }
    return clone;
  }

  private broadcastStateSync(): void {
    if (!this.room) return;
    this.broadcast(SOCKET_EVENTS.ROOM_STATE_SYNC, { room: this.getSanitizedRoom() });
  }

  private broadcast(event: string, payload: any, excludePlayerId?: string): void {
    const raw = encodeWsMessage(event, payload);
    const sockets = this.ctx.getWebSockets();
    const sentPlayerIds = new Set<string>();

    for (const ws of sockets) {
      try {
        const attachment = ws.deserializeAttachment() as WsAttachment | null;
        if (excludePlayerId && attachment?.playerId === excludePlayerId) continue;
        if (attachment?.playerId) {
          if (sentPlayerIds.has(attachment.playerId)) {
            // Already sent to this player via another active socket; close duplicate
            try { ws.close(1000, 'Duplicate socket pruned'); } catch {}
            continue;
          }
          sentPlayerIds.add(attachment.playerId);
        }
        ws.send(raw);
      } catch {
        // Socket dead
      }
    }
  }

  private async scheduleAlarm(type: AlarmType, delayMs: number, extra?: Partial<AlarmContext>): Promise<void> {
    this.alarmContext = { type, ...extra, dueAt: Date.now() + Math.max(100, delayMs) };
    await this.ctx.storage.put('alarmContext', this.alarmContext);
    await this.armNextAlarm();
  }

  private async armNextAlarm(): Promise<void> {
    const next = Math.min(this.alarmContext?.dueAt ?? Infinity, ...Object.values(this.reconnectDeadlines));
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
    else await this.ctx.storage.deleteAlarm();
  }

  private async persistReconnectDeadlines(): Promise<void> {
    await this.ctx.storage.put('reconnectDeadlines', this.reconnectDeadlines);
  }

  private async clearGameAlarms(): Promise<void> {
    this.alarmContext = null;
    this.reconnectDeadlines = {};
    await this.ctx.storage.delete(['alarmContext', 'reconnectDeadlines']);
    await this.ctx.storage.deleteAlarm();
  }

  private syncPublicRoomDirectory(): void {
    if (!this.room || !this.env?.MATCHMAKER) return;
    if (this.room.mode === 'duel' || this.room.mode === 'quick_match') return;

    const connectedHumans = Object.values(this.room.players).filter((p) => !p.isBot && p.isConnected);
    const hostPlayer =
      this.room.players[this.room.hostId] || connectedHumans[0] || Object.values(this.room.players)[0];
    const shouldRemove =
      this.isPrivateRoom ||
      this.room.status !== 'lobby' ||
      connectedHumans.length <= 0 ||
      connectedHumans.length >= (this.room.maxPlayers || 4);

    const payload = shouldRemove
      ? {
          code: this.room.code,
          action: 'remove',
        }
      : {
          code: this.room.code,
          name: `${hostPlayer?.displayName || 'Oyuncu'} Odası`,
          hostName: hostPlayer?.displayName || 'Oyuncu',
          category: this.room.category,
          categoryName: this.room.category,
          players: connectedHumans.length,
          maxPlayers: this.room.maxPlayers || 4,
          totalRounds: this.room.totalRounds || 5,
          questionTimeSec: this.room.questionTimeSec || 15,
          status: this.room.status,
          privacy: this.isPrivateRoom ? 'private' : 'public',
          hasPassword: Boolean(this.room.password),
        };

    try {
      const matchmakerId = this.env.MATCHMAKER.idFromName('global_matchmaker');
      const matchmakerStub = this.env.MATCHMAKER.get(matchmakerId);
      this.ctx.waitUntil(
        matchmakerStub
          .fetch('https://internal/rooms/public', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          .catch(() => {})
      );
    } catch {}
  }

  private async persist(): Promise<void> {
    if (this.room) {
      await this.ctx.storage.put('room', this.room);
      await this.ctx.storage.put('isPrivateRoom', this.isPrivateRoom);
      this.syncPublicRoomDirectory();
    }
  }
}

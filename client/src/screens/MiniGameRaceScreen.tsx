import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../services/supabaseClient';
import { GamePlayHost } from '../games/hub/GamePlayHost';
import { HUB } from '../games/hub/hubTheme';
import { reportGameResult } from '../games/hubStore';
import type { GameDefinition, GameResult } from '../games/types';
import {
  allFinished,
  createRoomCode,
  hostPlayerId,
  isValidRoomCode,
  normalizeRoomCode,
  parseRacePlayer,
  raceChannelName,
  rankRacePlayers,
  type RacePlayer,
} from '../games/multiplayer/raceLogic';
import { submitMiniGameResult, type MiniGameRewardAck } from '../games/rewardsApi';
import { loadMiniGameDefaults, saveMiniGameDefaults } from '../services/gameSettingsStorage';
import {
  MINI_GAME_SETTINGS,
  coerceMiniGameSettings,
  defaultMiniGameSettings,
  type MiniGameSettingDefinition,
  type MiniGameSettings,
} from '../games/miniGameSettings';

interface Props {
  game: GameDefinition;
  player: { id: string; displayName: string; isGuest: boolean };
  onExit: () => void;
  haptics: (kind: 'light' | 'success' | 'warning') => void;
}

type Stage = 'entry' | 'lobby' | 'playing' | 'results';

/**
 * Arkadaşla Oyna: aynı oda kodunu giren oyuncular aynı mini oyunu aynı anda
 * oynar. Skorlar Supabase Realtime presence kanalıyla paylaşılır; sıralama
 * bitişte hesaplanır ve kazanılan XP/jeton ortak hesap cüzdanına yazılır.
 *
 * Not: Bu mod eşzamanlı bir skor yarışıdır; oyunların iç mantığı değişmez.
 */
export const MiniGameRaceScreen: React.FC<Props> = ({ game, player, onExit, haptics }) => {
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<Stage>('entry');
  const [code, setCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [players, setPlayers] = useState<RacePlayer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [myResult, setMyResult] = useState<GameResult | null>(null);
  const [rewards, setRewards] = useState<MiniGameRewardAck | null>(null);
  const [settings, setSettings] = useState<MiniGameSettings>(() => defaultMiniGameSettings(game.id));
  const [settingsHydrated, setSettingsHydrated] = useState(false);
  const [activeSettings, setActiveSettings] = useState<MiniGameSettings | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsDefinition = MINI_GAME_SETTINGS[game.id];

  const channelRef = useRef<any>(null);
  const presenceRef = useRef<RacePlayer | null>(null);

  // Oda sahibinin bu oyun için son kullandığı kurallar cihazda saklanır.
  useEffect(() => {
    let active = true;
    setSettingsHydrated(false);
    loadMiniGameDefaults(game.id).then(saved => {
      if (!active) return;
      if (saved) setSettings(saved);
      setSettingsHydrated(true);
    }).catch(() => { if (active) setSettingsHydrated(true); });
    return () => { active = false; };
  }, [game.id]);
  const myFinishedAtRef = useRef<number | null>(null);
  const submittedRef = useRef(false);

  const accent = game.theme.accent;

  /** Presence kaydını günceller (kanal hazır değilse yalnızca yerelde tutar). */
  const track = useCallback((patch: Partial<RacePlayer>) => {
    const current = presenceRef.current;
    if (!current) return;
    const next = { ...current, ...patch };
    presenceRef.current = next;
    try {
      channelRef.current?.track?.(next);
    } catch {
      // Presence güncellenemezse oyun akışı bozulmamalı.
    }
  }, []);

  const flattenPresence = useCallback((state: Record<string, unknown[]>): RacePlayer[] => {
    const seen = new Map<string, RacePlayer>();
    for (const entries of Object.values(state || {})) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        const parsed = parseRacePlayer(entry);
        if (parsed) seen.set(parsed.playerId, parsed);
      }
    }
    return Array.from(seen.values());
  }, []);

  const resetToLobby = useCallback(() => {
    setMyResult(null);
    setRewards(null);
    setStartAt(null);
    setActiveSettings(null);
    submittedRef.current = false;
    myFinishedAtRef.current = null;
    setStage('lobby');
    track({ score: null, finishedAt: null, phase: 'lobby' });
  }, [track]);

  const leaveRoom = useCallback(() => {
    try {
      channelRef.current?.unsubscribe?.();
    } catch {
      // Kanal zaten kapanmış olabilir.
    }
    channelRef.current = null;
    presenceRef.current = null;
    setPlayers([]);
    setCode('');
    setStartAt(null);
    setMyResult(null);
    setRewards(null);
    submittedRef.current = false;
    myFinishedAtRef.current = null;
    setStage('entry');
  }, []);

  useEffect(() => () => {
    try {
      channelRef.current?.unsubscribe?.();
    } catch {
      // Bileşen kaldırılırken sessizce geç.
    }
  }, []);

  const connect = useCallback(async (roomCode: string, asHost: boolean) => {
    if (!supabase) {
      setError('Çok oyunculu mod şu an kullanılamıyor. Bağlantı ayarlarını kontrol et.');
      return;
    }
    if (!isValidRoomCode(roomCode)) {
      setError('Oda kodu 6 karakter olmalı.');
      return;
    }
    setBusy(true);
    setError(null);

    const me: RacePlayer = {
      playerId: player.id,
      displayName: player.displayName,
      score: null,
      finishedAt: null,
      joinedAt: Date.now(),
      host: asHost,
      phase: 'lobby',
    };
    presenceRef.current = me;

    const channel = supabase.channel(raceChannelName(roomCode), {
      config: { presence: { key: player.id } },
    });
    channelRef.current = channel;

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState?.() ?? {};
      setPlayers(flattenPresence(state as Record<string, unknown[]>));
    });

    channel.on('broadcast', { event: 'race:settings' }, ({ payload }: any) => {
      setSettings(coerceMiniGameSettings(game.id, payload?.settings));
    });

    channel.on('broadcast', { event: 'race:start' }, ({ payload }: any) => {
      const at = Number(payload?.at);
      const incoming = coerceMiniGameSettings(game.id, payload?.settings);
      setSettings(incoming);
      setActiveSettings(incoming);
      setStartAt(Number.isFinite(at) ? at : Date.now());
      setStage('playing');
      track({ phase: 'playing', score: null, finishedAt: null });
      myFinishedAtRef.current = null;
    });

    channel.on('broadcast', { event: 'race:finish' }, () => {
      setStage('results');
    });

    channel.on('broadcast', { event: 'race:rematch' }, () => {
      resetToLobby();
    });

    channel.subscribe(async (status: string) => {
      if (status === 'SUBSCRIBED') {
        setBusy(false);
        setCode(roomCode);
        setStage('lobby');
        try {
          await channel.track(me);
        } catch {
          setError('Odaya bağlanılamadı. Tekrar dene.');
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setBusy(false);
        setError('Odaya bağlanılamadı. İnternet bağlantını kontrol et.');
      }
    });
  }, [flattenPresence, game.id, player.displayName, player.id, resetToLobby, track]);

  // Geri sayım için hafif saat.
  useEffect(() => {
    if (stage !== 'playing' || startAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(timer);
  }, [stage, startAt]);

  const hostId = useMemo(() => hostPlayerId(players), [players]);
  const amHost = hostId === player.id;

  // Oda sahibi lobide kural değiştirdiğinde ve yeni oyuncu katıldığında
  // güncel kuralları herkese yayınlar; oyun başlayınca bu değerler sabitlenir.
  useEffect(() => {
    if (stage !== 'lobby' || !amHost || !settingsHydrated) return;
    void saveMiniGameDefaults(game.id, settings);
    try {
      channelRef.current?.send?.({
        type: 'broadcast',
        event: 'race:settings',
        payload: { settings, from: player.id },
      });
    } catch {
      // Kural yayını başarısız olsa da lobi çalışmaya devam eder.
    }
  }, [amHost, game.id, player.id, players.length, settings, settingsHydrated, stage]);

  const effectivePlayers = useMemo(() => {
    const merged = players.map(p =>
      p.playerId === player.id && myResult
        ? { ...p, score: Math.max(0, Math.round(myResult.score)), finishedAt: p.finishedAt ?? myFinishedAtRef.current }
        : p,
    );
    if (myResult && !merged.some(p => p.playerId === player.id)) {
      merged.push({
        playerId: player.id,
        displayName: player.displayName,
        score: Math.max(0, Math.round(myResult.score)),
        finishedAt: myFinishedAtRef.current,
        joinedAt: presenceRef.current?.joinedAt ?? Date.now(),
        host: amHost,
        phase: 'playing',
      });
    }
    return merged;
  }, [amHost, myResult, player.displayName, player.id, players]);

  const rankings = useMemo(() => rankRacePlayers(effectivePlayers), [effectivePlayers]);

  // Herkes bitirdiğinde sonuç ekranına geç.
  useEffect(() => {
    if (stage !== 'playing' || !myResult) return;
    if (allFinished(effectivePlayers)) setStage('results');
  }, [effectivePlayers, myResult, stage]);

  // Sonuç ekranında kendi ödülümü bir kez sunucuya bildir.
  useEffect(() => {
    if (stage !== 'results' || !myResult || submittedRef.current) return;
    submittedRef.current = true;
    if (!(Number(myResult.score) > 0)) {
      setRewards({ xp: 0, coins: 0, cappedByDailyLimit: false });
      return;
    }
    const mine = rankings.find(r => r.playerId === player.id);
    void submitMiniGameResult(game.id, myResult, { multiplayer: true, won: mine?.rank === 1 })
      .then(result => { if (result) setRewards(result); });
  }, [game.id, myResult, player.id, rankings, stage]);

  const handleResult = useCallback((result: GameResult) => {
    const finishedAt = Date.now();
    myFinishedAtRef.current = finishedAt;
    setMyResult(result);
    reportGameResult(game.id, result);
    haptics('success');
    track({ score: Math.max(0, Math.round(result.score)), finishedAt });
  }, [game.id, haptics, track]);

  const handleStart = useCallback(() => {
    const at = Date.now() + 3200;
    const frozen = coerceMiniGameSettings(game.id, settings);
    setActiveSettings(frozen);
    setStartAt(at);
    setStage('playing');
    setMyResult(null);
    setRewards(null);
    submittedRef.current = false;
    myFinishedAtRef.current = null;
    track({ phase: 'playing', score: null, finishedAt: null });
    try {
      channelRef.current?.send?.({ type: 'broadcast', event: 'race:start', payload: { at, settings: frozen } });
    } catch {
      setError('Başlatma sinyali gönderilemedi.');
    }
  }, [game.id, settings, track]);

  const handleFinishEarly = useCallback(() => {
    try {
      channelRef.current?.send?.({ type: 'broadcast', event: 'race:finish', payload: {} });
    } catch {
      // Sinyal gitmezse yerel sonuç yine gösterilir.
    }
    setStage('results');
  }, []);

  const handleRematch = useCallback(() => {
    try {
      channelRef.current?.send?.({ type: 'broadcast', event: 'race:rematch', payload: {} });
    } catch {
      // Sessizce geç; yerel sıfırlama yine yapılır.
    }
    resetToLobby();
  }, [resetToLobby]);

  const topPad = insets.top + 16;
  const countdown = startAt ? Math.max(0, Math.ceil((startAt - now) / 1000)) : 0;

  if (stage === 'playing' && startAt !== null) {
    if (now < startAt) {
      return (
        <View style={[styles.root, { paddingTop: topPad, backgroundColor: game.theme.surface }]}>
          <Text style={[styles.countLabel, { color: accent }]}>HAZIR OL</Text>
          <Text style={styles.countValue}>{countdown > 0 ? countdown : 'BAŞLA'}</Text>
          <Text style={styles.countMeta}>{game.title} · Oda {code}</Text>
        </View>
      );
    }
    if (myResult && !allFinished(effectivePlayers)) {
      return (
        <View style={[styles.root, { paddingTop: topPad }]}>
          <Text style={[styles.title, { color: accent }]}>Skorun: {Math.max(0, Math.round(myResult.score))}</Text>
          <Text style={styles.paragraph}>
            Diğer oyuncular bitirince sıralama ve ödüller gösterilecek. Oda {code}
          </Text>
          {effectivePlayers
            .slice()
            .sort((a, b) => a.joinedAt - b.joinedAt)
            .map(p => (
              <View key={p.playerId} style={styles.playerRow}>
                <Text style={styles.playerName}>{p.displayName}{p.playerId === player.id ? ' (sen)' : ''}</Text>
                <Text style={[styles.hint, { marginTop: 0 }]}>
                  {p.finishedAt !== null || (p.playerId === player.id && myResult) ? `${Math.max(0, Math.round(p.score ?? 0))} puan` : 'oynuyor…'}
                </Text>
              </View>
            ))}
          {amHost ? (
            <Pressable onPress={handleFinishEarly} style={styles.secondaryBtn} accessibilityRole="button">
              <Text style={styles.secondaryText}>Bekleyenleri beklemeden bitir</Text>
            </Pressable>
          ) : (
            <Text style={styles.hint}>Oda sahibi bekleniyor…</Text>
          )}
          <Pressable onPress={() => { leaveRoom(); onExit(); }} style={styles.secondaryBtn} accessibilityRole="button">
            <Text style={styles.secondaryText}>Çık</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.rootGame}>
        <GamePlayHost
          key={`${code}-${startAt}`}
          game={game}
          player={player}
          onExit={() => { leaveRoom(); onExit(); }}
          reportResult={handleResult}
          haptics={haptics}
          settings={activeSettings ?? coerceMiniGameSettings(game.id, settings)}
        />
        <View style={[styles.liveChip, { top: topPad }]}>
          <Text style={styles.liveChipText}>
            {effectivePlayers.filter(p => p.finishedAt !== null).length}/{Math.max(1, effectivePlayers.length)} bitti
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: topPad }]} testID="mini-game-race">
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => { if (stage === 'entry') onExit(); else leaveRoom(); }}
            accessibilityRole="button"
            accessibilityLabel={stage === 'entry' ? 'Geri' : 'Odadan ayrıl'}
            style={styles.backBtn}
          >
            <Text style={styles.backText}>{stage === 'entry' ? 'Geri' : 'Odadan ayrıl'}</Text>
          </Pressable>
          <Text style={styles.headerMeta}>{game.title}</Text>
        </View>

        {stage === 'entry' && (
          <>
            <Text style={[styles.title, { color: accent }]}>Arkadaşla Oyna</Text>
            <Text style={styles.paragraph}>
              Oda oluştur, kodu arkadaşlarınla paylaş. Herkes aynı anda aynı oyunu oynar; skorlar canlı olarak
              paylaşılır ve kazandığın XP ile jeton hesabına yazılır.
            </Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              onPress={() => { void connect(createRoomCode(), true); }}
              disabled={busy || !supabase}
              style={[styles.primaryBtn, { backgroundColor: accent, opacity: busy || !supabase ? 0.55 : 1 }]}
              accessibilityRole="button"
            >
              {busy ? <ActivityIndicator color={game.theme.onAccent} /> : <Text style={[styles.primaryText, { color: game.theme.onAccent }]}>Oda Oluştur</Text>}
            </Pressable>

            <Text style={styles.sectionLabel}>KODLA KATIL</Text>
            <TextInput
              value={joinCode}
              onChangeText={text => setJoinCode(normalizeRoomCode(text))}
              placeholder="6 haneli kod"
              placeholderTextColor={HUB.faint}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              style={styles.input}
              accessibilityLabel="Oda kodu"
            />
            <Pressable
              onPress={() => { void connect(normalizeRoomCode(joinCode), false); }}
              disabled={busy || joinCode.length !== 6 || !supabase}
              style={[styles.secondaryBtn, { opacity: busy || joinCode.length !== 6 || !supabase ? 0.5 : 1 }]}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>Odaya Katıl</Text>
            </Pressable>
            {!supabase ? <Text style={styles.hint}>Çok oyunculu mod için Supabase bağlantısı gerekli.</Text> : null}
          </>
        )}

        {stage === 'lobby' && (
          <>
            <Text style={styles.sectionLabel}>ODA KODU</Text>
            <Text style={[styles.code, { color: accent }]}>{code}</Text>
            <Text style={styles.paragraph}>Bu kodu arkadaşlarına gönder. Herkes katıldığında başlat.</Text>

            <Text style={styles.sectionLabel}>OYUNCULAR ({players.length})</Text>
            {players.length === 0 ? <Text style={styles.hint}>Oyuncular bekleniyor…</Text> : null}
            {players
              .slice()
              .sort((a, b) => a.joinedAt - b.joinedAt)
              .map(p => (
                <View key={p.playerId} style={styles.playerRow}>
                  <Text style={styles.playerName}>{p.displayName}{p.playerId === player.id ? ' (sen)' : ''}</Text>
                  {p.playerId === hostId ? <Text style={[styles.hostTag, { color: accent }]}>ODA SAHİBİ</Text> : null}
                </View>
              ))}

            {settingsDefinition ? (
              <View style={styles.settingsCard}>
                <Pressable
                  onPress={() => { haptics('light'); setSettingsOpen(open => !open); }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: settingsOpen }}
                  style={styles.settingsHeader}
                >
                  <View style={styles.flex}>
                    <Text style={styles.settingsTitle}>{settingsDefinition.title}</Text>
                    <Text style={styles.hint}>{amHost ? 'Kuralları düzenle' : 'Oda sahibi kuralları belirler'}</Text>
                  </View>
                  <Text style={[styles.settingsChevron, { color: accent }]}>{settingsOpen ? '−' : '+'}</Text>
                </Pressable>
                {settingsOpen ? settingsDefinition.settings.map((definition: MiniGameSettingDefinition) => {
                  const value = settings[definition.key] ?? definition.default;
                  return (
                    <View key={definition.key} style={styles.settingRow}>
                      <View style={styles.settingCopy}>
                        <Text style={styles.settingLabel}>{definition.label}</Text>
                        <Text style={styles.settingDescription}>{definition.description}</Text>
                      </View>
                      {definition.kind === 'toggle' ? (
                        <Switch
                          value={value === true}
                          disabled={!amHost}
                          onValueChange={next => setSettings(current => ({ ...current, [definition.key]: next }))}
                          trackColor={{ false: 'rgba(255,255,255,0.2)', true: accent }}
                          thumbColor={value === true ? '#101010' : '#D9CDF5'}
                          accessibilityLabel={definition.label}
                        />
                      ) : definition.kind === 'select' ? (
                        <View style={styles.settingOptions}>
                          {(definition.options ?? []).map(option => {
                            const selected = value === option.value;
                            return (
                              <Pressable
                                key={option.value}
                                disabled={!amHost}
                                onPress={() => setSettings(current => ({ ...current, [definition.key]: option.value }))}
                                style={[styles.settingOption, selected && { borderColor: accent }]}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                              >
                                <Text style={[styles.settingOptionText, selected && { color: accent }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : (
                        <View style={styles.settingStepper}>
                          <Pressable
                            disabled={!amHost || Number(value) <= (definition.min ?? 0)}
                            onPress={() => setSettings(current => ({ ...current, [definition.key]: Math.max(definition.min ?? 0, Number(value) - 1) }))}
                            style={styles.stepperButton}
                            accessibilityLabel={`${definition.label} azalt`}
                          ><Text style={styles.stepperText}>−</Text></Pressable>
                          <Text style={styles.stepperValue}>{String(value)}{definition.unit ? ` ${definition.unit}` : ''}</Text>
                          <Pressable
                            disabled={!amHost || Number(value) >= (definition.max ?? 999)}
                            onPress={() => setSettings(current => ({ ...current, [definition.key]: Math.min(definition.max ?? 999, Number(value) + 1) }))}
                            style={styles.stepperButton}
                            accessibilityLabel={`${definition.label} artır`}
                          ><Text style={styles.stepperText}>+</Text></Pressable>
                        </View>
                      )}
                    </View>
                  );
                }) : null}
                {!amHost ? <Text style={styles.hint}>Yalnızca oda sahibi kural değiştirebilir.</Text> : null}
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {amHost ? (
              <Pressable
                onPress={handleStart}
                disabled={players.length < 2}
                style={[styles.primaryBtn, { backgroundColor: accent, opacity: players.length < 2 ? 0.5 : 1 }]}
                accessibilityRole="button"
              >
                <Text style={[styles.primaryText, { color: game.theme.onAccent }]}>Yarışı Başlat</Text>
              </Pressable>
            ) : (
              <Text style={styles.hint}>Oda sahibinin başlatması bekleniyor…</Text>
            )}
            {amHost && players.length < 2 ? <Text style={styles.hint}>En az 2 oyuncu gerekli.</Text> : null}
          </>
        )}

        {stage === 'results' && (
          <>
            <Text style={[styles.title, { color: accent }]}>Yarış Sonucu</Text>
            {rankings.map(r => (
              <View key={r.playerId} style={[styles.resultRow, r.playerId === player.id && { borderColor: accent }]}>
                <Text style={styles.rank}>{r.rank}</Text>
                <View style={styles.flex}>
                  <Text style={styles.playerName}>{r.displayName}{r.playerId === player.id ? ' (sen)' : ''}</Text>
                  <Text style={styles.hint}>{r.finished ? 'Bitirdi' : 'Bitirmedi'}</Text>
                </View>
                <Text style={styles.score}>{r.score}</Text>
              </View>
            ))}

            <View style={styles.rewardBox}>
              {rewards ? (
                <>
                  <Text style={styles.rewardTitle}>Hesabına yazıldı</Text>
                  <Text style={styles.rewardValue}>+{rewards.xp} XP · +{rewards.coins} jeton</Text>
                  {rewards.cappedByDailyLimit ? (
                    <Text style={styles.hint}>Günlük mini oyun ödül sınırına ulaştın; kalan kısım yazılmadı.</Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.hint}>Ödül hesaplanıyor…</Text>
              )}
            </View>

            {amHost ? (
              <Pressable onPress={handleRematch} style={[styles.primaryBtn, { backgroundColor: accent }]} accessibilityRole="button">
                <Text style={[styles.primaryText, { color: game.theme.onAccent }]}>Tekrar Oyna</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => { leaveRoom(); onExit(); }} style={styles.secondaryBtn} accessibilityRole="button">
              <Text style={styles.secondaryText}>Oyun Merkezi'ne dön</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: HUB.bg, paddingHorizontal: 20 },
  rootGame: { flex: 1, backgroundColor: HUB.bg },
  scroll: { paddingBottom: 48 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  backBtn: { paddingVertical: 8, paddingRight: 12 },
  backText: { color: HUB.muted, fontSize: 14, fontFamily: HUB.font.semi },
  headerMeta: { color: HUB.faint, fontSize: 12, fontFamily: HUB.font.semi },
  title: { fontSize: 26, fontFamily: HUB.font.black, marginBottom: 10 },
  paragraph: { color: HUB.muted, fontSize: 14, lineHeight: 21, fontFamily: HUB.font.semi, marginBottom: 18 },
  sectionLabel: { color: HUB.faint, fontSize: 11, letterSpacing: 1.2, fontFamily: HUB.font.extra, marginTop: 18, marginBottom: 8 },
  primaryBtn: { minHeight: 52, borderRadius: HUB.radius.button, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontSize: 16, fontFamily: HUB.font.black },
  secondaryBtn: { minHeight: 46, borderRadius: HUB.radius.button, borderWidth: 1, borderColor: HUB.hairlineStrong, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  secondaryText: { color: HUB.text, fontSize: 14, fontFamily: HUB.font.bold },
  input: { backgroundColor: HUB.surface, borderRadius: HUB.radius.button, borderWidth: 1, borderColor: HUB.hairline, paddingHorizontal: 14, paddingVertical: 12, color: HUB.text, fontSize: 20, letterSpacing: 6, fontFamily: HUB.font.black },
  code: { fontSize: 44, letterSpacing: 8, fontFamily: HUB.font.black, marginBottom: 4 },
  playerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: HUB.hairline },
  playerName: { color: HUB.text, fontSize: 15, fontFamily: HUB.font.bold },
  hostTag: { fontSize: 10, letterSpacing: 1, fontFamily: HUB.font.extra },
  resultRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: HUB.hairline, borderRadius: HUB.radius.card, marginBottom: 8, gap: 12 },
  rank: { color: HUB.amber, fontSize: 18, fontFamily: HUB.font.black, width: 24 },
  score: { color: HUB.text, fontSize: 18, fontFamily: HUB.font.black },
  flex: { flex: 1 },
  rewardBox: { backgroundColor: HUB.surface, borderRadius: HUB.radius.card, padding: 14, marginTop: 14 },
  rewardTitle: { color: HUB.muted, fontSize: 12, fontFamily: HUB.font.semi, marginBottom: 4 },
  rewardValue: { color: HUB.amber, fontSize: 20, fontFamily: HUB.font.black },
  hint: { color: HUB.faint, fontSize: 12, lineHeight: 18, fontFamily: HUB.font.semi, marginTop: 6 },
  error: { color: '#FF7B7B', fontSize: 13, fontFamily: HUB.font.semi, marginTop: 8 },
  countLabel: { fontSize: 14, letterSpacing: 3, fontFamily: HUB.font.extra, textAlign: 'center', marginTop: 60 },
  countValue: { color: HUB.text, fontSize: 96, fontFamily: HUB.font.black, textAlign: 'center' },
  countMeta: { color: HUB.muted, fontSize: 14, fontFamily: HUB.font.semi, textAlign: 'center' },
  liveChip: { position: 'absolute', right: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: HUB.radius.chip, paddingHorizontal: 10, paddingVertical: 5 },
  liveChipText: { color: HUB.text, fontSize: 11, fontFamily: HUB.font.bold },
  settingsCard: { borderWidth: 1, borderColor: HUB.hairline, borderRadius: HUB.radius.card, backgroundColor: HUB.surface, padding: 14, marginTop: 18 },
  settingsHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingsTitle: { color: HUB.text, fontSize: 15, fontFamily: HUB.font.black },
  settingsChevron: { fontSize: 24, fontFamily: HUB.font.bold },
  settingRow: { borderTopWidth: 1, borderTopColor: HUB.hairline, paddingTop: 12, marginTop: 12, gap: 8 },
  settingCopy: { gap: 2 },
  settingLabel: { color: HUB.text, fontSize: 14, fontFamily: HUB.font.bold },
  settingDescription: { color: HUB.faint, fontSize: 11, lineHeight: 16, fontFamily: HUB.font.semi },
  settingOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  settingOption: { minHeight: 36, borderWidth: 1, borderColor: HUB.hairlineStrong, borderRadius: HUB.radius.chip, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  settingOptionText: { color: HUB.muted, fontSize: 12, fontFamily: HUB.font.bold },
  settingStepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperButton: { width: 38, height: 36, borderWidth: 1, borderColor: HUB.hairlineStrong, borderRadius: HUB.radius.chip, alignItems: 'center', justifyContent: 'center' },
  stepperText: { color: HUB.text, fontSize: 20, fontFamily: HUB.font.bold },
  stepperValue: { color: HUB.text, fontSize: 13, fontFamily: HUB.font.bold, minWidth: 74, textAlign: 'center' },
});

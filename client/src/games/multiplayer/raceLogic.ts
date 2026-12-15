/**
 * Arkadaşla yarış (mini oyunlar için çok oyunculu mod) saf mantığı.
 *
 * Akış: oda kodu ile aynı kanala katılan oyuncular aynı anda aynı mini oyunu
 * oynar; herkesin skoru bitirdiğinde paylaşılır ve sıralama hesaplanır.
 * Bu dosya React/Supabase bilmez; böylece mantık test edilebilir kalır.
 */

export type RacePhase = 'lobby' | 'playing';

export interface RacePlayer {
  playerId: string;
  displayName: string;
  /** Oyun bitmeden null. */
  score: number | null;
  /** Oyunu bitirdiği zaman (ms). */
  finishedAt: number | null;
  /** Kanala katılma zamanı; ev sahibi belirlemede ve eşitlikte kullanılır. */
  joinedAt: number;
  host: boolean;
  phase: RacePhase;
}

export interface RaceRanking {
  playerId: string;
  displayName: string;
  score: number;
  rank: number;
  finished: boolean;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const RACE_CODE_LENGTH = 6;

export function createRoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < RACE_CODE_LENGTH; i += 1) {
    const index = Math.floor(random() * CODE_ALPHABET.length) % CODE_ALPHABET.length;
    code += CODE_ALPHABET[index];
  }
  return code;
}

/** Kullanıcının yazdığı kodu kanonik hâle getirir (boşluk/tire temizler, büyütür). */
export function normalizeRoomCode(input: string): string {
  return String(input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, RACE_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return new RegExp(`^[${CODE_ALPHABET}]{${RACE_CODE_LENGTH}}$`).test(code);
}

export function raceChannelName(code: string): string {
  return `tavriko-race-${normalizeRoomCode(code)}`;
}

/** Ev sahibi: host işaretli en erken katılan; yoksa en erken katılan. */
export function hostPlayerId(players: RacePlayer[]): string | null {
  if (!players.length) return null;
  const sorted = [...players].sort((a, b) => {
    if (a.host !== b.host) return a.host ? -1 : 1;
    return a.joinedAt - b.joinedAt;
  });
  return sorted[0].playerId;
}

/** Herkes oyunu bitirdi mi? (En az bir oyuncu gerekir.) */
export function allFinished(players: RacePlayer[]): boolean {
  return players.length > 0 && players.every(p => p.finishedAt !== null);
}

/**
 * Sıralama: skor büyük olan önde; eşitlikte önce bitiren önde;
 * o da eşitse önce katılan önde. Bitirmeyenler 0 puanla sona yazılır.
 */
export function rankRacePlayers(players: RacePlayer[]): RaceRanking[] {
  const sorted = [...players].sort((a, b) => {
    const aScore = a.score ?? 0;
    const bScore = b.score ?? 0;
    if (aScore !== bScore) return bScore - aScore;
    const aFinished = a.finishedAt ?? Number.POSITIVE_INFINITY;
    const bFinished = b.finishedAt ?? Number.POSITIVE_INFINITY;
    if (aFinished !== bFinished) return aFinished - bFinished;
    return a.joinedAt - b.joinedAt;
  });
  return sorted.map((p, index) => ({
    playerId: p.playerId,
    displayName: p.displayName,
    score: Math.max(0, p.score ?? 0),
    rank: index + 1,
    finished: p.finishedAt !== null,
  }));
}

/** Presence kaydını güvenli biçimde RacePlayer'a çevirir (bozuk veri yok sayılır). */
export function parseRacePlayer(raw: unknown): RacePlayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, any>;
  const playerId = typeof value.playerId === 'string' ? value.playerId.slice(0, 64) : '';
  if (!playerId) return null;
  const score = Number(value.score);
  const finishedAt = Number(value.finishedAt);
  const joinedAt = Number(value.joinedAt);
  return {
    playerId,
    displayName: typeof value.displayName === 'string' && value.displayName.trim() ? value.displayName.trim().slice(0, 24) : 'Oyuncu',
    score: Number.isFinite(score) && value.score !== null ? Math.max(0, Math.round(score)) : null,
    finishedAt: Number.isFinite(finishedAt) && finishedAt > 0 ? finishedAt : null,
    joinedAt: Number.isFinite(joinedAt) && joinedAt > 0 ? joinedAt : Date.now(),
    host: value.host === true,
    phase: value.phase === 'playing' ? 'playing' : 'lobby',
  };
}

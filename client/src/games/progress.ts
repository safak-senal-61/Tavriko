import type { GameResult } from './types';

/**
 * Oyunlar arası ortak ilerleme: puan (XP), seviye, gün serisi ve başarımlar.
 * Saf mantık; depolama `progressStore.ts` içindedir. Bir oyun bu dosyayı bilmek zorunda değildir,
 * merkez her bitmiş oyunu buraya işler.
 */
export interface Progress {
  xp: number;
  totalPlays: number;
  /** Oynanan gün anahtarları (YYYY-MM-DD), en fazla 30 adet. */
  days: string[];
  /** Başarım kimliği -> açılma zamanı. */
  unlocked: Record<string, number>;
}

export const EMPTY_PROGRESS: Progress = { xp: 0, totalPlays: 0, days: [], unlocked: {} };

export interface AchievementContext {
  progress: Progress;
  gameId: string;
  result: GameResult;
  /** Bu oyun dahil, hiç oynanmış oyun kimlikleri. */
  playedGameIds: string[];
  /** Şu an oynanabilir tüm oyun kimlikleri. */
  availableGameIds: string[];
  streak: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  test: (c: AchievementContext) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_game', title: 'İlk Adım', description: 'Bir mini oyunu bitir.', test: c => c.progress.totalPlays >= 1 },
  { id: 'explorer', title: 'Kaşif', description: '3 farklı mini oyun oyna.', test: c => c.playedGameIds.length >= 3 },
  {
    id: 'all_rounder', title: 'Çok Yönlü', description: 'Oynanabilir tüm mini oyunları en az bir kez oyna.',
    test: c => c.availableGameIds.length >= 2 && c.availableGameIds.every(id => c.playedGameIds.includes(id)),
  },
  { id: 'regular', title: 'Müdavim', description: 'Toplam 10 oyun bitir.', test: c => c.progress.totalPlays >= 10 },
  { id: 'streak_3', title: 'Üç Gün Üst Üste', description: '3 gün art arda mini oyun oyna.', test: c => c.streak >= 3 },
  { id: 'xp_250', title: 'Yükselişte', description: '250 puana ulaş.', test: c => c.progress.xp >= 250 },
  { id: 'xp_1000', title: 'Usta Oyuncu', description: '1000 puana ulaş.', test: c => c.progress.xp >= 1000 },
];

export function achievementById(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find(a => a.id === id);
}

/** Bir sonuçtan kazanılan puan: katılım payı + skora bağlı, sınırlı bonus (oyunlar arası denge için). */
export function xpForResult(result: GameResult): number {
  const score = Number.isFinite(result.score) ? Math.max(0, result.score) : 0;
  return 10 + Math.min(60, Math.floor(Math.sqrt(score) * 2));
}

export function levelForXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}

/** Bir seviyeye ulaşmak için gereken toplam XP. */
export function xpForLevel(level: number): number {
  const l = Math.max(1, level) - 1;
  return 50 * l * l;
}

export function levelProgress(xp: number): { level: number; into: number; span: number; ratio: number } {
  const level = levelForXp(xp);
  const base = xpForLevel(level);
  const span = xpForLevel(level + 1) - base;
  const into = Math.max(0, xp - base);
  return { level, into, span, ratio: span > 0 ? Math.min(1, into / span) : 0 };
}

export function dayKey(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** `days` içinde, bugünden geriye doğru kesintisiz gün sayısı. */
export function currentStreak(days: string[], now: number): number {
  const set = new Set(days);
  let streak = 0;
  const cursor = new Date(now);
  while (set.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface ApplyOutcome {
  progress: Progress;
  gainedXp: number;
  leveledUpTo: number | null;
  unlocked: AchievementDef[];
  streak: number;
}

export function applyResult(
  prev: Progress,
  gameId: string,
  result: GameResult,
  ctx: { playedGameIds: string[]; availableGameIds: string[]; now?: number },
): ApplyOutcome {
  const now = ctx.now ?? Date.now();
  const gainedXp = xpForResult(result);
  const today = dayKey(now);
  const days = prev.days.includes(today) ? prev.days : [...prev.days, today].slice(-30);
  const base: Progress = { xp: prev.xp + gainedXp, totalPlays: prev.totalPlays + 1, days, unlocked: { ...prev.unlocked } };
  const streak = currentStreak(days, now);
  const playedGameIds = ctx.playedGameIds.includes(gameId) ? ctx.playedGameIds : [...ctx.playedGameIds, gameId];
  const unlocked: AchievementDef[] = [];
  for (const a of ACHIEVEMENTS) {
    if (base.unlocked[a.id]) continue;
    if (a.test({ progress: base, gameId, result, playedGameIds, availableGameIds: ctx.availableGameIds, streak })) {
      base.unlocked[a.id] = now;
      unlocked.push(a);
    }
  }
  const before = levelForXp(prev.xp);
  const after = levelForXp(base.xp);
  return { progress: base, gainedXp, leveledUpTo: after > before ? after : null, unlocked, streak };
}

export function parseProgress(raw: string | null): Progress {
  try {
    const d = raw ? JSON.parse(raw) : null;
    if (!d || typeof d !== 'object') return { ...EMPTY_PROGRESS };
    const unlocked: Record<string, number> = {};
    if (d.unlocked && typeof d.unlocked === 'object') {
      for (const [k, v] of Object.entries(d.unlocked)) if (Number.isFinite(v)) unlocked[k] = Number(v);
    }
    return {
      xp: Number.isFinite(d.xp) ? Math.max(0, d.xp) : 0,
      totalPlays: Number.isFinite(d.totalPlays) ? Math.max(0, d.totalPlays) : 0,
      days: Array.isArray(d.days) ? d.days.filter((x: unknown) => typeof x === 'string').slice(-30) : [],
      unlocked,
    };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

export interface PlayStat { plays: number; lastPlayedAt: number }

/**
 * Oyunlar arası bağlantı: oyuncuya sıradaki oyunu önerir.
 * Hiç oynanmamışlar önce, sonra en uzun süredir oynanmayan. Mevcut oyun hariç tutulur.
 */
export function suggestNextGame(availableIds: string[], history: Record<string, PlayStat | undefined>, currentId?: string): string | null {
  const pool = availableIds.filter(id => id !== currentId);
  if (pool.length === 0) return null;
  return [...pool].sort((a, b) => {
    const pa = history[a]; const pb = history[b];
    const ua = pa ? 1 : 0; const ub = pb ? 1 : 0;
    if (ua !== ub) return ua - ub;
    return (pa?.lastPlayedAt ?? 0) - (pb?.lastPlayedAt ?? 0) || a.localeCompare(b);
  })[0];
}

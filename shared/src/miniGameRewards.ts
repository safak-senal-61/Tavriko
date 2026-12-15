/**
 * Mini oyun ödülleri — TEK DOĞRULUK KAYNAĞI.
 *
 * Oyun Merkezi'ndeki mini oyunlar (Sıra Hafızası, Logo Bil, En Yakın Tahmin,
 * Renk Çarpışması, Hızlı Matematik) aynı hesap cüzdanını kullanır: burada
 * hesaplanan XP ve jeton doğrudan oyuncunun Tavriko hesabına yazılır.
 *
 * İlkeler:
 *  - Ödül skora bağlıdır ancak karekök ölçeklendiği için oyunlar arası skor
 *    aralıkları farklı olsa da kazanç dengeli kalır.
 *  - Tek oyun için üst sınır ve günlük üst sınır vardır; böylece tekrar tekrar
 *    oynayarak ekonomi şişirilemez.
 *  - Sunucu bu fonksiyonu kullanır; istemci yalnızca gösterim için aynı
 *    değerleri hesaplar. İstemciden gelen XP/jeton miktarı asla kabul edilmez.
 */

export const MINI_GAME_IDS = [
  'sequence-memory',
  'logo-quiz',
  'closest-guess',
  'color-clash',
  'quick-math',
] as const;

export type MiniGameId = (typeof MINI_GAME_IDS)[number];

export function isMiniGameId(value: unknown): value is MiniGameId {
  return typeof value === 'string' && (MINI_GAME_IDS as readonly string[]).includes(value);
}

/** Tek oyunda kazanılabilecek en yüksek ödül. */
export const MINI_GAME_MAX_XP = 40;
export const MINI_GAME_MAX_COINS = 10;

/** Bir oyuncunun mini oyunlardan günde kazanabileceği en yüksek ödül. */
export const MINI_GAME_DAILY_XP_CAP = 240;
export const MINI_GAME_DAILY_COINS_CAP = 60;

/** Çok oyunculu yarışta birinci olmanın ek ödülü. */
export const MINI_GAME_WIN_BONUS_XP = 6;
export const MINI_GAME_WIN_BONUS_COINS = 2;

export interface MiniGameRewardInput {
  /** Oyunun bildirdiği skor; geçersiz değerler 0 kabul edilir. */
  score: number;
  /** Çok oyunculu yarışta birinci mi? Tek oyunculu modda kullanılmaz. */
  won?: boolean;
  /** Çok oyunculu yarışta oynandı mı? */
  multiplayer?: boolean;
}

export interface MiniGameRewards {
  xp: number;
  coins: number;
}

/** Günlük sayaç: hangi UTC gününde ne kadar ödül verildiği. */
export interface MiniGameDailyUsage {
  /** YYYY-MM-DD (UTC). */
  day: string;
  xp: number;
  coins: number;
}

export function miniGameDayKey(at: number = Date.now()): string {
  return new Date(at).toISOString().slice(0, 10);
}

function safeScore(score: number): number {
  const n = Number(score);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Aşırı büyük istemci skorları ödülü şişirmesin diye üstten sınırlanır.
  return Math.min(1_000_000, Math.floor(n));
}

/**
 * Bir mini oyun sonucunun ham ödülü (günlük sınırdan bağımsız).
 * Skor 0 ise ödül yoktur: oyunu bitirmeden çıkıp ödül alınamaz.
 */
export function calculateMiniGameRewards(input: MiniGameRewardInput): MiniGameRewards {
  const score = safeScore(input.score);
  if (score <= 0) return { xp: 0, coins: 0 };

  const scaled = Math.floor(Math.sqrt(score));
  let xp = 8 + Math.min(26, scaled);
  let coins = 2 + Math.min(6, Math.floor(scaled / 4));

  if (input.multiplayer && input.won) {
    xp += MINI_GAME_WIN_BONUS_XP;
    coins += MINI_GAME_WIN_BONUS_COINS;
  }

  return {
    xp: Math.min(MINI_GAME_MAX_XP, xp),
    coins: Math.min(MINI_GAME_MAX_COINS, coins),
  };
}

/**
 * Günlük sınıra göre gerçekten yazılabilecek ödülü döndürür.
 * Sınır aşılmışsa kalan kadar verilir; negatif değer üretilmez.
 */
export function applyMiniGameDailyCap(
  rewards: MiniGameRewards,
  usage: MiniGameDailyUsage | undefined,
  at: number = Date.now(),
): MiniGameRewards & { cappedByDailyLimit: boolean } {
  const day = miniGameDayKey(at);
  const sameDay = usage && usage.day === day;
  const usedXp = sameDay ? Math.max(0, Number(usage!.xp) || 0) : 0;
  const usedCoins = sameDay ? Math.max(0, Number(usage!.coins) || 0) : 0;

  const xp = Math.max(0, Math.min(rewards.xp, MINI_GAME_DAILY_XP_CAP - usedXp));
  const coins = Math.max(0, Math.min(rewards.coins, MINI_GAME_DAILY_COINS_CAP - usedCoins));

  return {
    xp,
    coins,
    cappedByDailyLimit: xp < rewards.xp || coins < rewards.coins,
  };
}

/** Ödül yazıldıktan sonra günlük sayacın yeni hâli. */
export function nextMiniGameDailyUsage(
  usage: MiniGameDailyUsage | undefined,
  applied: MiniGameRewards,
  at: number = Date.now(),
): MiniGameDailyUsage {
  const day = miniGameDayKey(at);
  const sameDay = usage && usage.day === day;
  return {
    day,
    xp: (sameDay ? Math.max(0, Number(usage!.xp) || 0) : 0) + Math.max(0, applied.xp),
    coins: (sameDay ? Math.max(0, Number(usage!.coins) || 0) : 0) + Math.max(0, applied.coins),
  };
}

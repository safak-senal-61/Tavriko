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
export declare const MINI_GAME_IDS: readonly ["sequence-memory", "logo-quiz", "closest-guess", "color-clash", "quick-math"];
export type MiniGameId = (typeof MINI_GAME_IDS)[number];
export declare function isMiniGameId(value: unknown): value is MiniGameId;
/** Tek oyunda kazanılabilecek en yüksek ödül. */
export declare const MINI_GAME_MAX_XP = 40;
export declare const MINI_GAME_MAX_COINS = 10;
/** Bir oyuncunun mini oyunlardan günde kazanabileceği en yüksek ödül. */
export declare const MINI_GAME_DAILY_XP_CAP = 240;
export declare const MINI_GAME_DAILY_COINS_CAP = 60;
/** Çok oyunculu yarışta birinci olmanın ek ödülü. */
export declare const MINI_GAME_WIN_BONUS_XP = 6;
export declare const MINI_GAME_WIN_BONUS_COINS = 2;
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
export declare function miniGameDayKey(at?: number): string;
/**
 * Bir mini oyun sonucunun ham ödülü (günlük sınırdan bağımsız).
 * Skor 0 ise ödül yoktur: oyunu bitirmeden çıkıp ödül alınamaz.
 */
export declare function calculateMiniGameRewards(input: MiniGameRewardInput): MiniGameRewards;
/**
 * Günlük sınıra göre gerçekten yazılabilecek ödülü döndürür.
 * Sınır aşılmışsa kalan kadar verilir; negatif değer üretilmez.
 */
export declare function applyMiniGameDailyCap(rewards: MiniGameRewards, usage: MiniGameDailyUsage | undefined, at?: number): MiniGameRewards & {
    cappedByDailyLimit: boolean;
};
/** Ödül yazıldıktan sonra günlük sayacın yeni hâli. */
export declare function nextMiniGameDailyUsage(usage: MiniGameDailyUsage | undefined, applied: MiniGameRewards, at?: number): MiniGameDailyUsage;

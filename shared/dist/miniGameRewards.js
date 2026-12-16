"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.MINI_GAME_WIN_BONUS_COINS = exports.MINI_GAME_WIN_BONUS_XP = exports.MINI_GAME_DAILY_COINS_CAP = exports.MINI_GAME_DAILY_XP_CAP = exports.MINI_GAME_MAX_COINS = exports.MINI_GAME_MAX_XP = exports.MINI_GAME_IDS = void 0;
exports.isMiniGameId = isMiniGameId;
exports.miniGameDayKey = miniGameDayKey;
exports.calculateMiniGameRewards = calculateMiniGameRewards;
exports.applyMiniGameDailyCap = applyMiniGameDailyCap;
exports.nextMiniGameDailyUsage = nextMiniGameDailyUsage;
exports.MINI_GAME_IDS = [
    'sequence-memory',
    'logo-quiz',
    'closest-guess',
    'color-clash',
    'quick-math',
];
function isMiniGameId(value) {
    return typeof value === 'string' && exports.MINI_GAME_IDS.includes(value);
}
/** Tek oyunda kazanılabilecek en yüksek ödül. */
exports.MINI_GAME_MAX_XP = 40;
exports.MINI_GAME_MAX_COINS = 10;
/** Bir oyuncunun mini oyunlardan günde kazanabileceği en yüksek ödül. */
exports.MINI_GAME_DAILY_XP_CAP = 240;
exports.MINI_GAME_DAILY_COINS_CAP = 60;
/** Çok oyunculu yarışta birinci olmanın ek ödülü. */
exports.MINI_GAME_WIN_BONUS_XP = 6;
exports.MINI_GAME_WIN_BONUS_COINS = 2;
function miniGameDayKey(at = Date.now()) {
    return new Date(at).toISOString().slice(0, 10);
}
function safeScore(score) {
    const n = Number(score);
    if (!Number.isFinite(n) || n <= 0)
        return 0;
    // Aşırı büyük istemci skorları ödülü şişirmesin diye üstten sınırlanır.
    return Math.min(1_000_000, Math.floor(n));
}
/**
 * Bir mini oyun sonucunun ham ödülü (günlük sınırdan bağımsız).
 * Skor 0 ise ödül yoktur: oyunu bitirmeden çıkıp ödül alınamaz.
 */
function calculateMiniGameRewards(input) {
    const score = safeScore(input.score);
    if (score <= 0)
        return { xp: 0, coins: 0 };
    const scaled = Math.floor(Math.sqrt(score));
    let xp = 8 + Math.min(26, scaled);
    let coins = 2 + Math.min(6, Math.floor(scaled / 4));
    if (input.multiplayer && input.won) {
        xp += exports.MINI_GAME_WIN_BONUS_XP;
        coins += exports.MINI_GAME_WIN_BONUS_COINS;
    }
    return {
        xp: Math.min(exports.MINI_GAME_MAX_XP, xp),
        coins: Math.min(exports.MINI_GAME_MAX_COINS, coins),
    };
}
/**
 * Günlük sınıra göre gerçekten yazılabilecek ödülü döndürür.
 * Sınır aşılmışsa kalan kadar verilir; negatif değer üretilmez.
 */
function applyMiniGameDailyCap(rewards, usage, at = Date.now()) {
    const day = miniGameDayKey(at);
    const sameDay = usage && usage.day === day;
    const usedXp = sameDay ? Math.max(0, Number(usage.xp) || 0) : 0;
    const usedCoins = sameDay ? Math.max(0, Number(usage.coins) || 0) : 0;
    const xp = Math.max(0, Math.min(rewards.xp, exports.MINI_GAME_DAILY_XP_CAP - usedXp));
    const coins = Math.max(0, Math.min(rewards.coins, exports.MINI_GAME_DAILY_COINS_CAP - usedCoins));
    return {
        xp,
        coins,
        cappedByDailyLimit: xp < rewards.xp || coins < rewards.coins,
    };
}
/** Ödül yazıldıktan sonra günlük sayacın yeni hâli. */
function nextMiniGameDailyUsage(usage, applied, at = Date.now()) {
    const day = miniGameDayKey(at);
    const sameDay = usage && usage.day === day;
    return {
        day,
        xp: (sameDay ? Math.max(0, Number(usage.xp) || 0) : 0) + Math.max(0, applied.xp),
        coins: (sameDay ? Math.max(0, Number(usage.coins) || 0) : 0) + Math.max(0, applied.coins),
    };
}

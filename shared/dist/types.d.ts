import { type NickEffectsPreference } from './nickStyles';
export type CategoryId = 'geography' | 'mathematics' | 'general_culture' | 'history' | 'science_tech' | 'space_astronomy' | 'sports' | 'cinema_tv' | 'music' | 'literature' | 'biology' | 'physics_chemistry' | 'logic_puzzles' | 'language_vocab' | 'art_culture' | 'food_gastronomy' | 'animals_wildlife' | 'nature_ecology' | 'gaming_videogames' | 'anime_manga' | 'cartoons_animation' | 'comics_superheroes' | 'fantasy_fiction' | 'social_internet' | 'mythology_ancient' | 'hobbies_leisure' | 'daily_life' | 'turkey_special' | 'mixed';
export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'expert';
export type ReviewStatus = 'pending_review' | 'approved' | 'published' | 'rejected';
export type GameMode = 'duel' | 'quick_match' | 'friends_private' | 'ranked_random' | 'free_for_all' | 'team_battle' | 'tournament' | 'daily_challenge' | 'single_practice';
export interface SubCategoryInfo {
    id: string;
    name: string;
    emoji: string;
    /** Bu alt kategorideki yayında olan soru sayısı (canlı hesaplanır) */
    questionCount?: number;
}
export interface CategoryInfo {
    id: CategoryId;
    name: string;
    description: string;
    icon: string;
    primaryColor: string;
    accentColor: string;
    totalQuestions: number;
    subCategories?: SubCategoryInfo[];
}
export interface QuestionOption {
    id: string;
    text: string;
}
export interface Question {
    id: string;
    categoryId: CategoryId;
    subCategory?: string;
    difficulty: DifficultyLevel;
    text: string;
    options: QuestionOption[];
    correctOptionId: string;
    explanation: string;
    sourceOrVerification?: string;
    language?: string;
    contentHash?: string;
    reviewStatus?: ReviewStatus;
    createdAt?: string;
    reviewedAt?: string;
    reviewedBy?: string;
    rejectionReason?: string;
    targetPool?: 'standard' | 'daily_challenge' | 'custom_room';
    isDailyChallenge?: boolean;
    isCustomRoomOnly?: boolean;
    modelMetadata?: {
        model: string;
        promptVersion: string;
    };
    timeLimitSec?: number;
}
export interface ClientQuestion {
    /** Short-lived proof provided only for authenticated practice questions. */
    jokerProof?: string;
    /** Live room capability, also identifies the exact round instance. */
    jokerRoundStartedAt?: number;
    jokerTactics?: 'friendly';
    jokerCapabilities?: {
        replacement?: boolean;
        freeze?: boolean;
        shield?: boolean;
        gold?: boolean;
        nextRound?: boolean;
    };
    /** Absolute timestamps are only sent by the authoritative Worker. */
    jokerDeadline?: number;
    jokerPauseUntil?: number;
    jokerPauseRemainingMs?: number;
    jokerFrozen?: boolean;
    jokerSkipped?: boolean;
    /** Only sent to the authenticated owner when reconnecting. */
    jokerEffect?: JokerEffect;
    id: string;
    categoryId: CategoryId;
    difficulty: DifficultyLevel;
    text: string;
    options: QuestionOption[];
    roundNumber: number;
    totalRounds: number;
    timeLimitSec: number;
    /** Live rooms include the remaining server time, including when a player reconnects. */
    timeRemainingMs?: number;
    /** Sorunun ait olduğu alt kategori adı (ör. "Nişancı Oyunları (FPS)") */
    subCategory?: string;
}
export interface Player {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    score: number;
    currentStreak: number;
    isReady: boolean;
    isHost: boolean;
    team?: 'red' | 'blue';
    isConnected: boolean;
    hasAnsweredCurrentRound: boolean;
    lastAnswerTimeMs?: number;
    lastSelectedOptionId?: string;
    lastAnswerIsCorrect?: boolean;
    lastPointsAwarded?: number;
    lastSpeedBonus?: number;
    totalResponseTimeMs: number;
    correctAnswersCount: number;
    rewardStarted?: boolean;
    rewardAnswers?: number;
    jokerRound?: {
        effect?: JokerEffect;
        question?: Question;
        extensionMs?: number;
        pausedMs?: number;
        pauseUntil?: number;
        frozen?: boolean;
        tried?: boolean;
        skipped?: boolean;
    };
    jokerSupportNext?: boolean;
    jokerGoldEarned?: boolean;
    isBot?: boolean;
}
export type RoomStatus = 'lobby' | 'countdown' | 'question_active' | 'round_result' | 'intermission' | 'game_over';
export interface GameRoom {
    code: string;
    mode: GameMode;
    hostId: string;
    status: RoomStatus;
    category: CategoryId;
    /** Seçiliyse sorular yalnızca bu alt kategoriden gelir (alt kategori id'si) */
    subCategory?: string;
    difficulty: DifficultyLevel;
    maxPlayers: number;
    currentRound: number;
    totalRounds: number;
    questionTimeSec: number;
    penaltyForWrong: boolean;
    /** Odaya giriş için gereken en az oyuncu sayısı. */
    minPlayers?: number;
    /** Oyun başlamadan önce tüm bağlı oyuncuların hazır olması gerekir. */
    readyRequired?: boolean;
    /** 0 kapalı; aksi halde lobi bu saniye kadar bekleyip oyunu otomatik başlatır. */
    autoStartSec?: number;
    /** Doğru cevap serilerine puan bonusu uygulanır. */
    streakBonus?: boolean;
    /** Son soruda doğru cevaplar iki kat puan kazandırır. */
    lastRoundDouble?: boolean;
    /** Yanlış cevapta düşülecek puan (0 cezasız). */
    wrongPenaltyPoints?: number;
    /** Eşit puanda sıralamayı belirleyen kural. */
    tieBreaker?: 'response_time' | 'correct_answers';
    /** Aynı sorunun aynı oyunda ikinci kez gelmesini engeller. */
    noRepeatQuestions?: boolean;
    categories?: CategoryId[];
    mixedCategories?: boolean;
    privacy?: 'public' | 'private' | 'password';
    password?: string;
    hasPassword?: boolean;
    players: Record<string, Player>;
    currentQuestion?: Question;
    roundStartedAt?: number;
    scores: Record<string, number>;
    /** Oda sahibinin lobi sohbetinde susturduğu oyuncular. */
    mutedPlayerIds?: string[];
}
export interface PublicRoomSummary {
    code: string;
    name?: string;
    hostName: string;
    category: string;
    categoryName?: string;
    playerCount: number;
    maxPlayers: number;
    questionTimeSec: number;
    totalRounds: number;
    penaltyForWrong: boolean;
    status: RoomStatus;
    createdAt: number;
}
export interface LobbyMessagePayload {
    id: string;
    roomCode: string;
    playerId: string;
    displayName: string;
    avatarUrl?: string;
    text: string;
    timestamp: number;
}
export interface CustomRoomSettings {
    maxPlayers: number;
    totalRounds: number;
    difficulty: DifficultyLevel | 'mixed';
    questionTimeSec: number;
    minPlayers?: number;
    readyRequired?: boolean;
    autoStartSec?: number;
    streakBonus?: boolean;
    lastRoundDouble?: boolean;
    wrongPenaltyPoints?: number;
    tieBreaker?: 'response_time' | 'correct_answers';
    noRepeatQuestions?: boolean;
    categories?: CategoryId[];
    /** Tek alt kategori seçildiyse alt kategori id'si; sorular yalnızca ondan gelir */
    subCategory?: string;
    mixedCategories?: boolean;
    penaltyForWrong?: boolean;
    privacy?: 'public' | 'private';
    password?: string;
    hasPassword?: boolean;
}
export interface AnswerSubmission {
    roomCode: string;
    questionId: string;
    selectedOptionId: string;
    clientTimestamp: number;
}
export interface RoundResult {
    roundNumber: number;
    correctOptionId: string;
    explanation: string;
    playerAnswers: Record<string, {
        selectedOptionId: string;
        isCorrect: boolean;
        pointsEarned: number;
        speedBonus: number;
        streak: number;
        timeMs: number;
        skipped?: boolean;
    }>;
    leaderboard: PlayerScoreSummary[];
}
export interface PlayerScoreSummary {
    playerId: string;
    displayName: string;
    avatarUrl?: string;
    score: number;
    rank: number;
    streak: number;
    team?: 'red' | 'blue';
    isHost: boolean;
    isBot?: boolean;
    correctAnswersCount?: number;
}
export interface PlayerResult {
    playerId: string;
    name: string;
    score: number;
    avgResponseTimeMs: number;
    correctCount: number;
}
export interface MatchQuestionReviewItem {
    roundNumber: number;
    questionText: string;
    userAnswerText?: string;
    correctAnswerText: string;
    isCorrect: boolean;
    isTimeout: boolean;
    pointsEarned: number;
    explanation?: string;
}
export interface FinalMatchSummary {
    roomCode: string;
    mode: GameMode;
    totalRounds: number;
    podium: {
        first?: PlayerScoreSummary;
        second?: PlayerScoreSummary;
        third?: PlayerScoreSummary;
    };
    rankings: PlayerScoreSummary[];
    teamScores?: {
        red: number;
        blue: number;
        winner: 'red' | 'blue' | 'tie';
    };
    questionReviews?: MatchQuestionReviewItem[];
}
export declare const GOLD_HUNT_BONUS = 140;
export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type ItemCategory = 'chest' | 'key' | 'booster' | 'joker' | 'cosmetic' | 'badge' | 'avatar' | 'frame' | 'name_effect' | 'background';
export interface InventoryItem {
    id: string;
    name: string;
    desc: string;
    qty: number;
    category?: ItemCategory;
    rarity?: ItemRarity;
    icon?: string;
    equipped?: boolean;
    /** Kozmetiğin bu kopyası kuşanıldığında başlayacak süre (saat). Varsayılan 1. */
    durationHours?: number;
    /** Başka bir kozmetik kuşanılınca saklanan eşyanın kalan süresi (ms). Sunucu doldurur. */
    remainingMs?: number;
}
export interface NotificationItem {
    id: string;
    type: 'duel' | 'reward' | 'league' | 'friend' | 'system' | 'friend_request' | 'match_invite';
    title: string;
    sub: string;
    timeText: string;
    /** Bildirimin oluşturulma zamanı (epoch ms). İstemci tam saati bundan biçimlendirir. */
    createdAt?: number;
    handled?: 'accepted' | 'declined' | null;
    senderId?: string;
    senderName?: string;
    senderAvatar?: string;
    roomCode?: string;
}
export interface UserSettings {
    sfxEnabled?: boolean;
    sfxVolume?: '25' | '50' | '75' | '100';
    musicEnabled?: boolean;
    musicVolume?: '25' | '50' | '75' | '100';
    hapticsEnabled?: boolean;
    hapticIntensity?: 'light' | 'medium' | 'strong';
    timerAlertSound?: boolean;
    victoryMelody?: boolean;
    smoothAnimations?: boolean;
    batterySaver?: boolean;
    ambientGlow?: boolean;
    /** Animasyonlu nick efekti kalitesi: otomatik / tam / hafif / kapalı */
    nickEffects?: NickEffectsPreference;
    textSize?: 'normal' | 'large';
    buttonSpring?: boolean;
    defaultDifficulty?: 'easy' | 'medium' | 'hard';
    questionCount?: number;
    questionTimeSec?: number;
    penaltyForWrong?: boolean;
    autoNextQuestion?: boolean;
    doubleTapProtection?: boolean;
    notifsEnabled?: boolean;
    duelInvitesAllowed?: boolean;
    roomInvitesAllowed?: boolean;
    onlineStatusVisible?: boolean;
    profilePublic?: boolean;
    friendRequestsAllowed?: boolean;
    dailyReminder?: boolean;
    seasonAlerts?: boolean;
    friendActivity?: boolean;
    themeMode?: 'dark' | 'vibrant' | 'midnight';
    equippedTitle?: string;
    /**
     * 2x XP hızlandırıcısının (booster_xp_2x_1h / booster_xp_2x_24h) bitiş zamanı.
     * Sunucu tarafından yazılır; istemci yalnızca okur (profildeki kalan süre barı için).
     */
    xpBoosterExpiresAt?: string;
    /** 3x XP iksirinin (booster_xp_3x_1h) bitiş zamanı — sunucu yazılır, istemci okur. */
    xp3BoosterExpiresAt?: string;
    /** 2x Altın iksirinin (booster_coin_2x_1h / _24h) bitiş zamanı — sunucu yazılır, istemci okur. */
    coinBoosterExpiresAt?: string;
    /** Yerine başkası kuşanılan süreli kozmetiklerin kalan süreleri — yalnızca sunucu yazar. */
    cosmeticStash?: Array<{
        slot: 'frame' | 'background' | 'nameEffect' | 'badge';
        itemId: string;
        name: string;
        remainingMs: number;
        storedAt: number;
    }>;
    /** Bildirim kutusunun son görüldüğü an (epoch ms) — yalnızca /social/notifications/seen yazar. */
    notificationsSeenAt?: number;
    /** Yasal metin onayı (sunucu tarafından yazılır, istemci değiştiremez). */
    legalConsent?: {
        version: string;
        acceptedAt: string;
        documents: string[];
        method: 'register' | 'google' | 'in_app';
    };
}
export interface UserProfile {
    isGuest?: boolean;
    id: string;
    username: string;
    displayName: string;
    email?: string;
    fullName?: string;
    countryCode?: string;
    countryName?: string;
    phone?: string;
    birthDate?: string;
    gender?: string;
    bio?: string;
    avatarUrl?: string;
    friendCode?: string;
    level: number;
    xp: number;
    seasonXp?: number;
    hasPremiumPass?: boolean;
    coins: number;
    gems?: number;
    dailyStreak?: number;
    dailyChallenge?: {
        lastCompletedDate?: string;
        completedToday?: boolean;
        streakDay?: number;
    };
    rankTitle: string;
    rankPoints: number;
    profileCompletionPct?: number;
    inventory?: InventoryItem[];
    claimedSeasonTiers?: number[];
    claimedSeasonFreeTiers?: number[];
    claimedSeasonPremiumTiers?: number[];
    equippedFrame?: string;
    equippedBadge?: string;
    equippedNameEffect?: string;
    equippedBackground?: string;
    /** Süreli (rental) profil kozmetikleri — süre dolunca otomatik düşer */
    equippedFrameExpiresAt?: number;
    equippedBadgeExpiresAt?: number;
    equippedNameEffectExpiresAt?: number;
    equippedBackgroundExpiresAt?: number;
    /** Kullanıcının engellediği oyuncular */
    blockedUserIds?: string[];
    activeBoosterExpiresAt?: number;
    /** 3x XP iksiri (booster_xp_3x_1h) bitiş zamanı (ms) — sunucu yazar, istemci okur */
    xp3BoosterExpiresAt?: number;
    /** 2x Altın iksiri (booster_coin_2x_1h / 24h) bitiş zamanı (ms) — sunucu yazar, istemci okur */
    coinBoosterExpiresAt?: number;
    friendIds?: string[];
    notifications?: NotificationItem[];
    eventProgress?: Record<string, {
        progress: number;
        completed: boolean;
        claimed: boolean;
    }>;
    stats: {
        totalMatches: number;
        wins: number;
        correctAnswers: number;
        totalAnswers: number;
        bestStreak: number;
        avgResponseTimeMs: number;
    };
    categoryMastery: Partial<Record<CategoryId, {
        level: number;
        correctCount: number;
    }>>;
    settings?: UserSettings;
}
export interface QuestionStats {
    total: number;
    pending: number;
    approved: number;
    published: number;
    rejected: number;
    byCategory?: Partial<Record<CategoryId, number>>;
    byDifficulty?: Partial<Record<DifficultyLevel, number>>;
    matrix?: Record<string, Record<string, number>>;
    pools?: Record<string, number>;
    categoriesDetail?: Array<{
        id: CategoryId;
        name: string;
        icon: string;
        total: number;
        easy: number;
        medium: number;
        hard: number;
        expert: number;
    }>;
}
export interface LevelProgress {
    level: number;
    rankTitle: string;
    currentLevelXp: number;
    nextLevelXpRequired: number;
    progressPct: number;
    totalXp: number;
}
/**
 * Dengeli ve erişilebilir seviye eğrisi (maç başına ~15-35 XP kazanılır):
 * - Seviye 1→2: 150 XP (~6 maç), 2→3: 200, 3→4: 260, 4→5: 330, 5→6: 400
 * - Seviye 6..10: her seviye +80 XP (10→11: 800 XP)
 * - Seviye 11..20: her seviye +120 XP (20→21: 2.000 XP)
 * - Seviye 21..30: her seviye +200 XP (30→31: 4.000 XP)
 * - Seviye 31+: her seviye +300 XP
 * Önceki eğriye göre (1→2: 500 XP, 10→11: 8.300 XP) belirgin şekilde kolaydır.
 */
export declare function getXpRequiredForLevel(level: number): number;
export declare function calculateLevelFromXp(totalXp?: number): LevelProgress;
export interface SeasonReward {
    type: 'coin' | 'gem' | 'joker' | 'booster' | 'frame' | 'badge' | 'name_effect' | 'background';
    amount: number;
    title: string;
    itemId?: string;
    rarity?: ItemRarity;
}
export interface SeasonTierItem {
    tier: number;
    requiredSeasonXp: number;
    freeReward: SeasonReward;
    premiumReward: SeasonReward;
}
export declare function generateSeason1Tiers(): SeasonTierItem[];
export type ShopProductCategory = 'featured' | 'diamonds' | 'gold' | 'avatars' | 'frames' | 'name_effects' | 'boosters' | 'jokers' | 'backgrounds';
export interface ShopProduct {
    id: string;
    name: string;
    desc: string;
    category: ShopProductCategory;
    price: number;
    currency: 'coins' | 'gems' | 'try';
    rarity: ItemRarity;
    badge?: string;
    bonusText?: string;
    discountPct?: number;
    grantItems?: {
        id: string;
        name: string;
        desc: string;
        qty: number;
        category: ItemCategory;
        rarity: ItemRarity;
    }[];
    grantCoins?: number;
    grantGems?: number;
}
export declare const LOW_GEMS = 100;
export declare const LOW_COINS = 500;
export declare const JOKER_GROUPS: readonly [{
    readonly id: "hint";
    readonly label: "İpuçları";
}, {
    readonly id: "remove";
    readonly label: "Şık Eleme";
}, {
    readonly id: "tactic";
    readonly label: "Taktikler";
}];
export type JokerGroup = typeof JOKER_GROUPS[number]['id'];
export declare const JOKERS: readonly [{
    readonly id: "joker_eliminate";
    readonly name: "Tek Eleme";
    readonly desc: "Bir yanlış şıkkı kaldırır.";
    readonly price: 250;
    readonly eliminated: 1;
    readonly group: "remove";
}, {
    readonly id: "joker_half";
    readonly name: "Yarı Yarıya";
    readonly desc: "İki yanlış şıkkı kaldırır.";
    readonly price: 450;
    readonly eliminated: 2;
    readonly group: "remove";
}, {
    readonly id: "joker_initial";
    readonly name: "İlk Karakter";
    readonly desc: "Doğru şıkkın ilk harfini veya rakamını gösterir.";
    readonly price: 200;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_word_count";
    readonly name: "Kelime Sayısı";
    readonly desc: "Doğru şıkkın kaç kelime olduğunu gösterir.";
    readonly price: 150;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_nearest";
    readonly name: "Hedefi Bul";
    readonly desc: "Sayısal soruda doğru değere en yakın yanlış şıkkı işaretler.";
    readonly price: 180;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_prophecy";
    readonly name: "Kehanet";
    readonly desc: "Doğru şıkkı sana işaretler. Antrenman, botlu ve arkadaş maçlarında.";
    readonly price: 700;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_reveal";
    readonly name: "Cevap Göster";
    readonly desc: "Doğru cevabın metnini gösterir. Antrenman, botlu ve arkadaş maçlarında.";
    readonly price: 700;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_dice";
    readonly name: "Şans Zarı";
    readonly desc: "Rastgele bir şıkkı önerir; sen onaylamadan cevap göndermez.";
    readonly price: 100;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_streak_guard";
    readonly name: "Seri Koruyucu";
    readonly desc: "Bu soruda yanlış seçersen serini korur. Botlu ve arkadaş maçlarında.";
    readonly price: 250;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_lightning";
    readonly name: "Şimşek Cevap";
    readonly desc: "İlk 5 saniyede doğru cevap verirsen %50 ek puan. Botlu ve arkadaş maçlarında.";
    readonly price: 220;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_double";
    readonly name: "Çifte Puan";
    readonly desc: "Bu soruda doğru cevap puanını ikiye katlar. Botlu ve arkadaş maçlarında.";
    readonly price: 400;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_retry";
    readonly name: "İkinci Şans";
    readonly desc: "İlk cevabın yanlışsa süre dolmadan bir kez daha dene. Botlu ve arkadaş maçlarında.";
    readonly price: 320;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_pause";
    readonly name: "Zaman Molası";
    readonly desc: "Kendi sayacını 5 saniye durdur. Botlu ve arkadaş maçlarında.";
    readonly price: 200;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_support";
    readonly name: "Sihirli Destek";
    readonly desc: "Sonraki soruda bir yanlış şıkkı eler ve ilk karakteri gösterir. Botlu ve arkadaş maçlarında.";
    readonly price: 300;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_probe";
    readonly name: "Kralın Hakkı";
    readonly desc: "Bir şıkkı cevap göndermeden önce test et. Botlu ve arkadaş maçlarında.";
    readonly price: 420;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_gold_hunt";
    readonly name: "Altın Avı";
    readonly desc: "Bu soruyu doğru yanıtla ve maçı bitir: +140 altın. Botlu ve arkadaş maçlarında, maç başına en çok bir ödül.";
    readonly price: 100;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_replace";
    readonly name: "Soru Değiştir";
    readonly desc: "Yedek bir soru varsa yalnızca senin sorunu değiştirir. Botlu ve arkadaş maçlarında.";
    readonly price: 350;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_audience";
    readonly name: "Halk Desteği";
    readonly desc: "Önceki gerçek maçların şık tercihlerini gösterir. En az 5 kayıtlı cevap gerekir. Botlu ve arkadaş maçlarında.";
    readonly price: 200;
    readonly eliminated: 0;
    readonly group: "hint";
}, {
    readonly id: "joker_extra_time";
    readonly name: "Ek Süre";
    readonly desc: "Kendi soruna 15 saniye ekle. Botlu ve arkadaş maçlarında.";
    readonly price: 280;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_skip";
    readonly name: "Pas Geç";
    readonly desc: "Bu soruyu puan almadan pas geç; sonraki tur için diğer oyuncuları bekle. Botlu ve arkadaş maçlarında.";
    readonly price: 100;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_shield";
    readonly name: "Koruma Kalkanı";
    readonly desc: "Yanlış cevabın puan cezasını bu turda önler. Yalnızca ceza açık arkadaş odalarında, puanın varsa.";
    readonly price: 160;
    readonly eliminated: 0;
    readonly group: "tactic";
}, {
    readonly id: "joker_freeze";
    readonly name: "Zaman Dondurma";
    readonly desc: "Henüz cevaplamamış rakibin sayacını ve şıklarını 15 saniye dondur. Botlu ve iki kişilik arkadaş maçlarında.";
    readonly price: 450;
    readonly eliminated: 0;
    readonly group: "tactic";
}];
export type JokerId = typeof JOKERS[number]['id'];
export declare const SEASON_1_TIERS: SeasonTierItem[];
export type JokerAction = 'retry' | 'pause' | 'support' | 'probe' | 'gold' | 'replace' | 'extra_time' | 'skip' | 'shield' | 'freeze';
export interface JokerEffect {
    eliminated: string[];
    hint?: string;
    highlightedOptionId?: string;
    modifier?: 'streak_guard' | 'lightning' | 'double';
    action?: JokerAction;
    votes?: Record<string, number>;
}
/**
 * Süreli kozmetik mağaza ürünleri için süre seçenekleri: 1 saatten en fazla 1
 * aya kadar. Fiyat, ürünün temel fiyatı süre çarpanıyla ölçeklenir.
 */
export declare const SHOP_DURATIONS: {
    id: string;
    label: string;
    hours: number;
    mult: number;
}[];
/** Süre kimliğine göre tanım (bulunamazsa 1 saat) */
export declare function getShopDuration(durationId?: string | null): {
    id: string;
    label: string;
    hours: number;
    mult: number;
};
/** Ürün süreli bir kozmetik mi? (çerçeve, rozet, isim efekti, arka plan) */
export declare function isCosmeticProduct(p: ShopProduct): boolean;
/** Ürünün seçilen süredeki fiyatı: temel fiyat x süre çarpanı (5'e yuvarlanır) */
export declare function shopPriceForDuration(p: ShopProduct, durationId?: string | null): number;
/** Sezon kozmetik ödülleri en fazla 1 ay geçerlidir */
export declare const SEASON_REWARD_HOURS: number;
/** Animated Nick paketlerinin mağaza ürünleri (tek kaynak: nickStyles.ts) */
export declare const NICK_SHOP_PRODUCTS: ShopProduct[];
export declare const SHOP_CATALOG: ShopProduct[];
export interface GameEvent {
    id: string;
    type: 'daily' | 'weekly' | 'special';
    title: string;
    desc: string;
    targetCount: number;
    currentCount?: number;
    started?: boolean;
    completed?: boolean;
    claimed?: boolean;
    metric: 'matches_played' | 'correct_answers' | 'wins' | 'streak' | 'category_solved';
    categoryFilter?: CategoryId;
    rewardCoins: number;
    rewardGems: number;
    rewardXp: number;
    rewardSeasonXp: number;
    rewardItem?: {
        id: string;
        name: string;
        desc: string;
        qty: number;
        category: ItemCategory;
        rarity: ItemRarity;
    };
    endsInHours: number;
}
export declare const EVENT_DEFINITIONS: {
    rewardCoins: number;
    rewardGems: number;
    id: string;
    type: "daily" | "weekly" | "special";
    title: string;
    desc: string;
    targetCount: number;
    currentCount?: number;
    started?: boolean;
    completed?: boolean;
    claimed?: boolean;
    metric: "matches_played" | "correct_answers" | "wins" | "streak" | "category_solved";
    categoryFilter?: CategoryId;
    rewardXp: number;
    rewardSeasonXp: number;
    rewardItem?: {
        id: string;
        name: string;
        desc: string;
        qty: number;
        category: ItemCategory;
        rarity: ItemRarity;
    };
    endsInHours: number;
}[];
export interface DailyChallengeConfig {
    dayNumber: number;
    totalQuestions: number;
    requiredCorrect: number;
    rewardXp: number;
    rewardCoins: number;
    rewardGems: number;
    rewardChest?: string;
    description: string;
}
export declare function getDailyChallengeConfig(streakDay?: number): DailyChallengeConfig;

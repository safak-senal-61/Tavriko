import { NICK_STYLES, type NickEffectsPreference } from './nickStyles';
export type CategoryId =
  | 'geography'
  | 'mathematics'
  | 'general_culture'
  | 'history'
  | 'science_tech'
  | 'space_astronomy'
  | 'sports'
  | 'cinema_tv'
  | 'music'
  | 'literature'
  | 'biology'
  | 'physics_chemistry'
  | 'logic_puzzles'
  | 'language_vocab'
  | 'art_culture'
  | 'food_gastronomy'
  | 'animals_wildlife'
  | 'nature_ecology'
  | 'gaming_videogames'
  | 'anime_manga'
  | 'cartoons_animation'
  | 'comics_superheroes'
  | 'fantasy_fiction'
  | 'social_internet'
  | 'mythology_ancient'
  | 'hobbies_leisure'
  | 'daily_life'
  | 'turkey_special'
  | 'mixed';

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'expert';

export type ReviewStatus = 'pending_review' | 'approved' | 'published' | 'rejected';

export type GameMode =
  | 'duel'
  | 'quick_match'
  | 'friends_private'
  | 'ranked_random'
  | 'free_for_all'
  | 'team_battle'
  | 'tournament'
  | 'daily_challenge'
  | 'single_practice';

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

// Client-safe question omitting correctOptionId
export interface ClientQuestion {
  /** Short-lived proof provided only for authenticated practice questions. */
  jokerProof?: string;
  /** Live room capability, also identifies the exact round instance. */
  jokerRoundStartedAt?: number;
  jokerTactics?: 'friendly';
  jokerCapabilities?: { replacement?: boolean; freeze?: boolean; shield?: boolean; gold?: boolean; nextRound?: boolean };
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

export type RoomStatus =
  | 'lobby'
  | 'countdown'
  | 'question_active'
  | 'round_result'
  | 'intermission'
  | 'game_over';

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
  maxPlayers: number; // 2, 4, 6, 8, 10
  totalRounds: number; // 5, 10, 15, 20, 30
  difficulty: DifficultyLevel | 'mixed';
  questionTimeSec: number; // 10, 15, 20, 30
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

export const GOLD_HUNT_BONUS = 140;

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type ItemCategory =
  | 'chest'
  | 'key'
  | 'booster'
  | 'joker'
  | 'cosmetic'
  | 'badge'
  | 'avatar'
  | 'frame'
  | 'name_effect'
  | 'background';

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
  equippedTitle?: string; // Player-chosen display title (persisted in users.settings jsonb)
  /**
   * 2x XP hızlandırıcısının (booster_xp_2x_1h / booster_xp_2x_24h) bitiş zamanı.
   * Sunucu tarafından yazılır; istemci yalnızca okur (profildeki kalan süre barı için).
   */
  xpBoosterExpiresAt?: string; // ISO tarih; sunucu yetkili kaynağıdır
  /** 3x XP iksirinin (booster_xp_3x_1h) bitiş zamanı — sunucu yazılır, istemci okur. */
  xp3BoosterExpiresAt?: string; // ISO tarih
  /** 2x Altın iksirinin (booster_coin_2x_1h / _24h) bitiş zamanı — sunucu yazılır, istemci okur. */
  coinBoosterExpiresAt?: string; // ISO tarih
  /** Yerine başkası kuşanılan süreli kozmetiklerin kalan süreleri — yalnızca sunucu yazar. */
  cosmeticStash?: Array<{ slot: 'frame' | 'background' | 'nameEffect' | 'badge'; itemId: string; name: string; remainingMs: number; storedAt: number }>;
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
  seasonXp?: number; // Season 1 Pass XP (0..25000)
  hasPremiumPass?: boolean; // Season 1 Premium Pass ownership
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
  claimedSeasonTiers?: number[]; // Legacy array
  claimedSeasonFreeTiers?: number[]; // Free track claimed tiers 1..50
  claimedSeasonPremiumTiers?: number[]; // Premium track claimed tiers 1..50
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
  eventProgress?: Record<string, { progress: number; completed: boolean; claimed: boolean }>;
  stats: {
    totalMatches: number;
    wins: number;
    correctAnswers: number;
    totalAnswers: number;
    bestStreak: number;
    avgResponseTimeMs: number;
  };
  categoryMastery: Partial<Record<CategoryId, { level: number; correctCount: number }>>;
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
  currentLevelXp: number; // XP within this level
  nextLevelXpRequired: number; // XP needed to level up
  progressPct: number; // 0..100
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
export function getXpRequiredForLevel(level: number): number {
  if (level <= 1) return 150;
  if (level === 2) return 200;
  if (level === 3) return 260;
  if (level === 4) return 330;
  if (level === 5) return 400;
  if (level <= 10) {
    return 400 + (level - 5) * 80;
  }
  if (level <= 20) {
    return 800 + (level - 10) * 120;
  }
  if (level <= 30) {
    return 2000 + (level - 20) * 200;
  }
  return 4000 + (level - 30) * 300;
}

export function calculateLevelFromXp(totalXp: number = 0): LevelProgress {
  const safeXp = Math.max(0, Math.floor(totalXp || 0));
  let level = 1;
  let prevThreshold = 0;
  let neededForNext = getXpRequiredForLevel(1);
  let currentThreshold = neededForNext;

  while (safeXp >= currentThreshold && level < 100) {
    level++;
    prevThreshold = currentThreshold;
    neededForNext = getXpRequiredForLevel(level);
    currentThreshold += neededForNext;
  }

  const currentLevelXp = safeXp - prevThreshold;
  const nextLevelXpRequired = neededForNext;
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((currentLevelXp / nextLevelXpRequired) * 100))
  );

  const rankTitle =
    level >= 50
      ? 'Evrenin Hakimi'
      : level >= 40
      ? 'Efsanevi Deha'
      : level >= 30
      ? 'Büyük Üstat'
      : level >= 20
      ? 'Usta Bilgin'
      : level >= 15
      ? 'Stratejist'
      : level >= 10
      ? 'Bilgi Şövalyesi'
      : level >= 6
      ? 'Usta Kaşif'
      : level >= 3
      ? 'Yükselen Yıldız'
      : 'Acemi Kaşif';

  return {
    level,
    rankTitle,
    currentLevelXp,
    nextLevelXpRequired,
    progressPct,
    totalXp: safeXp,
  };
}

// -------------------------------------------------------------
// Season 1: 50 Tiers Specification
// -------------------------------------------------------------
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

function seasonGoldReward(reward: SeasonReward): SeasonReward {
  if (reward.type !== 'gem') return reward;
  const amount = reward.amount * 10;
  return { ...reward, type: 'coin', amount, title: `${amount.toLocaleString('tr-TR')} Altın` };
}

function seasonJokerReward(itemId: JokerId, amount: number, rarity: ItemRarity): SeasonReward {
  const joker = JOKERS.find(item => item.id === itemId)!;
  return { type: 'joker', itemId, amount, title: joker.name, rarity };
}

// Helper generating 50 rich, balanced tiers for Season 1
export function generateSeason1Tiers(): SeasonTierItem[] {
  const tiers: SeasonTierItem[] = [];

  for (let i = 1; i <= 50; i++) {
    const requiredSeasonXp = i * 400; // Tier 1: 400 XP ... Tier 50: 20,000 XP

    // Free Track Rewards
    let freeReward: SeasonReward;
    if (i === 1) {
      freeReward = { type: 'coin', amount: 500, title: '500 Altın', rarity: 'common' };
    } else if (i === 5) {
      freeReward = seasonJokerReward('joker_eliminate', 2, 'common');
    } else if (i === 10) {
      freeReward = seasonJokerReward('joker_initial', 2, 'rare');
    } else if (i === 15) {
      freeReward = { type: 'gem', amount: 30, title: '30 Elmas', rarity: 'rare' };
    } else if (i === 20) {
      freeReward = seasonJokerReward('joker_half', 2, 'rare');
    } else if (i === 25) {
      freeReward = seasonJokerReward('joker_eliminate', 3, 'rare');
    } else if (i === 30) {
      freeReward = { type: 'booster', amount: 1, title: '2x XP (1 Saat)', itemId: 'booster_xp_2x_1h', rarity: 'rare' };
    } else if (i === 35) {
      freeReward = seasonJokerReward('joker_half', 3, 'epic');
    } else if (i === 40) {
      freeReward = { type: 'gem', amount: 80, title: '80 Elmas', rarity: 'epic' };
    } else if (i === 45) {
      freeReward = seasonJokerReward('joker_initial', 4, 'epic');
    } else if (i === 50) {
      freeReward = { type: 'badge', amount: 1, title: 'Sezon 1 Şampiyonu Rozeti', itemId: 'badge_season_1_champ', rarity: 'legendary' };
    } else if (i % 5 === 0) {
      freeReward = { type: 'gem', amount: 15 + Math.floor(i / 2), title: `${15 + Math.floor(i / 2)} Elmas`, rarity: 'rare' };
    } else if (i % 2 === 0) {
      freeReward = { type: 'coin', amount: 300 + i * 25, title: `${300 + i * 25} Altın`, rarity: 'common' };
    } else {
      freeReward = { type: 'gem', amount: 5 + Math.floor(i / 5), title: `${5 + Math.floor(i / 5)} Elmas`, rarity: 'common' };
    }

    // Premium Pass Track Rewards (3x-5x value + exclusive cosmetics)
    let premiumReward: SeasonReward;
    if (i === 1) {
      premiumReward = { type: 'frame', amount: 1, title: 'Sezon 1 Neon Çerçeve', itemId: 'frame_neon', rarity: 'epic' };
    } else if (i === 5) {
      premiumReward = { type: 'coin', amount: 2200, title: '2.200 Altın', rarity: 'epic' };
    } else if (i === 10) {
      premiumReward = { type: 'name_effect', amount: 1, title: 'Gold Nick', itemId: 'name_glow_gold', rarity: 'epic' };
    } else if (i === 15) {
      premiumReward = seasonJokerReward('joker_half', 4, 'epic');
    } else if (i === 20) {
      premiumReward = { type: 'frame', amount: 1, title: 'Kraliyet Altın Çerçeve', itemId: 'frame_gold', rarity: 'legendary' };
    } else if (i === 25) {
      premiumReward = seasonJokerReward('joker_initial', 5, 'epic');
    } else if (i === 30) {
      premiumReward = { type: 'background', amount: 1, title: 'Nebula Profil Arka Planı', itemId: 'bg_nebula', rarity: 'legendary' };
    } else if (i === 35) {
      premiumReward = seasonJokerReward('joker_half', 6, 'legendary');
    } else if (i === 40) {
      premiumReward = { type: 'name_effect', amount: 1, title: 'Fire Nick', itemId: 'name_gradient_fire', rarity: 'legendary' };
    } else if (i === 45) {
      premiumReward = { type: 'coin', amount: 8000, title: '8.000 Altın', rarity: 'mythic' };
    } else if (i === 50) {
      premiumReward = { type: 'frame', amount: 1, title: 'Alev Çerçevesi (Mitolojik)', itemId: 'frame_flame', rarity: 'mythic' };
    } else if (i % 4 === 0) {
      premiumReward = { type: 'coin', amount: 1500 + i * 40, title: `${(1500 + i * 40).toLocaleString('tr-TR')} Altın`, rarity: 'epic' };
    } else if (i % 2 === 0) {
      premiumReward = { type: 'gem', amount: 35 + i * 2, title: `${35 + i * 2} Elmas`, rarity: 'rare' };
    } else {
      premiumReward = { type: 'coin', amount: 1200 + i * 60, title: `${1200 + i * 60} Altın`, rarity: 'rare' };
    }

    tiers.push({
      tier: i,
      requiredSeasonXp,
      freeReward: seasonGoldReward(freeReward),
      premiumReward: seasonGoldReward(premiumReward),
    });
  }

  return tiers;
}

// -------------------------------------------------------------
// Comprehensive Shop Catalog
// -------------------------------------------------------------
export type ShopProductCategory =
  | 'featured'
  | 'diamonds'
  | 'gold'
  | 'avatars'
  | 'frames'
  | 'name_effects'
  | 'boosters'
  | 'jokers'
  | 'backgrounds';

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
  grantItems?: { id: string; name: string; desc: string; qty: number; category: ItemCategory; rarity: ItemRarity }[];
  grantCoins?: number;
  grantGems?: number;
}

export const LOW_GEMS = 100;
export const LOW_COINS = 500;
export const JOKER_GROUPS = [
  { id: 'hint', label: 'İpuçları' },
  { id: 'remove', label: 'Şık Eleme' },
  { id: 'tactic', label: 'Taktikler' },
] as const;
export type JokerGroup = typeof JOKER_GROUPS[number]['id'];
export const JOKERS = [
  { id: 'joker_eliminate', name: 'Tek Eleme', desc: 'Bir yanlış şıkkı kaldırır.', price: 250, eliminated: 1, group: 'remove' },
  { id: 'joker_half', name: 'Yarı Yarıya', desc: 'İki yanlış şıkkı kaldırır.', price: 450, eliminated: 2, group: 'remove' },
  { id: 'joker_initial', name: 'İlk Karakter', desc: 'Doğru şıkkın ilk harfini veya rakamını gösterir.', price: 200, eliminated: 0, group: 'hint' },
  { id: 'joker_word_count', name: 'Kelime Sayısı', desc: 'Doğru şıkkın kaç kelime olduğunu gösterir.', price: 150, eliminated: 0, group: 'hint' },
  { id: 'joker_nearest', name: 'Hedefi Bul', desc: 'Sayısal soruda doğru değere en yakın yanlış şıkkı işaretler.', price: 180, eliminated: 0, group: 'hint' },
  { id: 'joker_prophecy', name: 'Kehanet', desc: 'Doğru şıkkı sana işaretler. Antrenman, botlu ve arkadaş maçlarında.', price: 700, eliminated: 0, group: 'hint' },
  { id: 'joker_reveal', name: 'Cevap Göster', desc: 'Doğru cevabın metnini gösterir. Antrenman, botlu ve arkadaş maçlarında.', price: 700, eliminated: 0, group: 'hint' },
  { id: 'joker_dice', name: 'Şans Zarı', desc: 'Rastgele bir şıkkı önerir; sen onaylamadan cevap göndermez.', price: 100, eliminated: 0, group: 'tactic' },
  { id: 'joker_streak_guard', name: 'Seri Koruyucu', desc: 'Bu soruda yanlış seçersen serini korur. Botlu ve arkadaş maçlarında.', price: 250, eliminated: 0, group: 'tactic' },
  { id: 'joker_lightning', name: 'Şimşek Cevap', desc: 'İlk 5 saniyede doğru cevap verirsen %50 ek puan. Botlu ve arkadaş maçlarında.', price: 220, eliminated: 0, group: 'tactic' },
  { id: 'joker_double', name: 'Çifte Puan', desc: 'Bu soruda doğru cevap puanını ikiye katlar. Botlu ve arkadaş maçlarında.', price: 400, eliminated: 0, group: 'tactic' },
  { id: 'joker_retry', name: 'İkinci Şans', desc: 'İlk cevabın yanlışsa süre dolmadan bir kez daha dene. Botlu ve arkadaş maçlarında.', price: 320, eliminated: 0, group: 'tactic' },
  { id: 'joker_pause', name: 'Zaman Molası', desc: 'Kendi sayacını 5 saniye durdur. Botlu ve arkadaş maçlarında.', price: 200, eliminated: 0, group: 'tactic' },
  { id: 'joker_support', name: 'Sihirli Destek', desc: 'Sonraki soruda bir yanlış şıkkı eler ve ilk karakteri gösterir. Botlu ve arkadaş maçlarında.', price: 300, eliminated: 0, group: 'hint' },
  { id: 'joker_probe', name: 'Kralın Hakkı', desc: 'Bir şıkkı cevap göndermeden önce test et. Botlu ve arkadaş maçlarında.', price: 420, eliminated: 0, group: 'hint' },
  { id: 'joker_gold_hunt', name: 'Altın Avı', desc: 'Bu soruyu doğru yanıtla ve maçı bitir: +140 altın. Botlu ve arkadaş maçlarında, maç başına en çok bir ödül.', price: 100, eliminated: 0, group: 'tactic' },
  { id: 'joker_replace', name: 'Soru Değiştir', desc: 'Yedek bir soru varsa yalnızca senin sorunu değiştirir. Botlu ve arkadaş maçlarında.', price: 350, eliminated: 0, group: 'tactic' },
  { id: 'joker_audience', name: 'Halk Desteği', desc: 'Önceki gerçek maçların şık tercihlerini gösterir. En az 5 kayıtlı cevap gerekir. Botlu ve arkadaş maçlarında.', price: 200, eliminated: 0, group: 'hint' },
  { id: 'joker_extra_time', name: 'Ek Süre', desc: 'Kendi soruna 15 saniye ekle. Botlu ve arkadaş maçlarında.', price: 280, eliminated: 0, group: 'tactic' },
  { id: 'joker_skip', name: 'Pas Geç', desc: 'Bu soruyu puan almadan pas geç; sonraki tur için diğer oyuncuları bekle. Botlu ve arkadaş maçlarında.', price: 100, eliminated: 0, group: 'tactic' },
  { id: 'joker_shield', name: 'Koruma Kalkanı', desc: 'Yanlış cevabın puan cezasını bu turda önler. Yalnızca ceza açık arkadaş odalarında, puanın varsa.', price: 160, eliminated: 0, group: 'tactic' },
  { id: 'joker_freeze', name: 'Zaman Dondurma', desc: 'Henüz cevaplamamış rakibin sayacını ve şıklarını 15 saniye dondur. Botlu ve iki kişilik arkadaş maçlarında.', price: 450, eliminated: 0, group: 'tactic' },
] as const satisfies readonly { id: string; name: string; desc: string; price: number; eliminated: number; group: JokerGroup }[];
export type JokerId = typeof JOKERS[number]['id'];
export const SEASON_1_TIERS = generateSeason1Tiers();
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
export const SHOP_DURATIONS: { id: string; label: string; hours: number; mult: number }[] = [
  { id: '1h', label: '1 Saat', hours: 1, mult: 1 },
  { id: '1d', label: '1 Gün', hours: 24, mult: 3 },
  { id: '3d', label: '3 Gün', hours: 72, mult: 5 },
  { id: '1w', label: '1 Hafta', hours: 168, mult: 8 },
  { id: '30d', label: '30 Gün', hours: 720, mult: 15 },
];

/** Süre kimliğine göre tanım (bulunamazsa 1 saat) */
export function getShopDuration(durationId?: string | null): { id: string; label: string; hours: number; mult: number } {
  return SHOP_DURATIONS.find((d) => d.id === durationId) || SHOP_DURATIONS[0];
}

/** Ürün süreli bir kozmetik mi? (çerçeve, rozet, isim efekti, arka plan) */
export function isCosmeticProduct(p: ShopProduct): boolean {
  return (p.grantItems || []).some(
    (g) => g.category === 'frame' || g.category === 'badge' || g.category === 'name_effect' || g.category === 'background'
  );
}

/** Ürünün seçilen süredeki fiyatı: temel fiyat x süre çarpanı (5'e yuvarlanır) */
export function shopPriceForDuration(p: ShopProduct, durationId?: string | null): number {
  if (!isCosmeticProduct(p)) return p.price;
  const d = getShopDuration(durationId);
  if (d.mult <= 1) return p.price;
  return Math.max(p.price, Math.round((p.price * d.mult) / 5) * 5);
}

/** Sezon kozmetik ödülleri en fazla 1 ay geçerlidir */
export const SEASON_REWARD_HOURS = 24 * 30;

/** Animated Nick paketlerinin mağaza ürünleri (tek kaynak: nickStyles.ts) */
export const NICK_SHOP_PRODUCTS: ShopProduct[] = [...NICK_STYLES]
  .sort((a, b) => a.order - b.order)
  .map((s): ShopProduct => ({
    id: s.styleId,
    name: s.name,
    desc: `${s.desc} Seçtiğin süre boyunca aktif.`,
    category: 'name_effects',
    price: s.price,
    currency: 'gems',
    rarity: s.rarity,
    badge: s.badge ?? 'SÜRELİ',
    grantItems: [{ id: s.styleId, name: s.name, desc: 'Seçtiğin süre boyunca aktif animasyonlu nick stili', qty: 1, category: 'name_effect', rarity: s.rarity }],
  }));

export const SHOP_CATALOG: ShopProduct[] = [
  ...JOKERS.map((j): ShopProduct => ({
    id: j.id, name: j.name, desc: j.desc, category: 'jokers', price: j.price,
    currency: 'coins', rarity: j.eliminated === 1 ? 'common' : 'rare',
    grantItems: [{ id: j.id, name: j.name, desc: j.desc, qty: 1, category: 'joker', rarity: 'rare' }],
  })),
  // --- Diamonds (Real Money) ---
  {
    id: 'gems_100',
    name: '100 Elmas',
    desc: 'Kozmetik alışverişi için başlangıç paketi',
    category: 'diamonds',
    price: 39.99,
    currency: 'try',
    rarity: 'common',
    grantGems: 100,
  },
  {
    id: 'gems_300',
    name: '330 Elmas',
    desc: '300 + 30 Bonus Elmas!',
    category: 'diamonds',
    price: 99.99,
    currency: 'try',
    rarity: 'rare',
    bonusText: '+30 BONUS',
    grantGems: 330,
  },
  {
    id: 'gems_600',
    name: '700 Elmas',
    desc: '600 + 100 Bonus Elmas!',
    category: 'diamonds',
    price: 189.99,
    currency: 'try',
    rarity: 'epic',
    bonusText: '+100 BONUS',
    grantGems: 700,
  },
  {
    id: 'gems_1500',
    name: '1.850 Elmas',
    desc: '1.500 + 350 Büyük Bonus Elmas!',
    category: 'diamonds',
    price: 449.99,
    currency: 'try',
    rarity: 'legendary',
    bonusText: '+350 BONUS',
    badge: 'EN AVANTAJLI',
    grantGems: 1850,
  },

  // --- Gold (Diamonds) ---
  {
    id: 'coins_1000',
    name: '1.000 Altın',
    desc: 'Oda kurmak ve mağazada kullanmak için altın kesesi',
    category: 'gold',
    price: 10,
    currency: 'gems',
    rarity: 'common',
    grantCoins: 1000,
  },
  {
    id: 'coins_3000',
    name: '3.500 Altın',
    desc: '3.000 + 500 Bonus Altın!',
    category: 'gold',
    price: 30,
    currency: 'gems',
    rarity: 'rare',
    bonusText: '+500 BONUS',
    grantCoins: 3500,
  },
  {
    id: 'coins_10000',
    name: '12.000 Altın',
    desc: '10.000 + 2.000 Bonus Altın!',
    category: 'gold',
    price: 90,
    currency: 'gems',
    rarity: 'epic',
    bonusText: '+2.000 BONUS',
    grantCoins: 12000,
  },
  {
    id: 'coins_30000',
    name: '40.000 Altın',
    desc: '30.000 + 10.000 Devasa Altın Hazinesi!',
    category: 'gold',
    price: 250,
    currency: 'gems',
    rarity: 'legendary',
    bonusText: '+10.000 BONUS',
    grantCoins: 40000,
  },

  // --- Frames ---
  {
    id: 'frame_neon',
    name: 'Siber Neon Çerçeve',
    desc: 'Avatarınıza göz alıcı neon mavi ve pembe siber ışık efekti verir.',
    category: 'frames',
    price: 60,
    currency: 'gems',
    rarity: 'epic',
    grantItems: [{ id: 'frame_neon', name: 'Siber Neon Çerçeve', desc: 'Neon avatar çerçevesi', qty: 1, category: 'frame', rarity: 'epic' }],
  },
  {
    id: 'frame_gold',
    name: 'Kraliyet Altın Çerçeve',
    desc: 'Kraliyet saraylarına layık 24 ayar parıldayan altın çerçeve.',
    category: 'frames',
    price: 90,
    currency: 'gems',
    rarity: 'legendary',
    grantItems: [{ id: 'frame_gold', name: 'Kraliyet Altın Çerçeve', desc: 'Altın profil çerçevesi', qty: 1, category: 'frame', rarity: 'legendary' }],
  },
  {
    id: 'frame_flame',
    name: 'Alev Çerçevesi',
    desc: 'Her maçta rakiplerinize meydan okuyan mitolojik alev animasyonu.',
    category: 'frames',
    price: 150,
    currency: 'gems',
    rarity: 'mythic',
    badge: 'ÖZEL',
    grantItems: [{ id: 'frame_flame', name: 'Alev Çerçevesi', desc: 'Ateşli profil çerçevesi', qty: 1, category: 'frame', rarity: 'mythic' }],
  },
  {
    id: 'frame_dragon_phoenix',
    name: 'Ejderha ve Anka Çerçevesi',
    desc: 'Kadim ejderha ile alevden anka avatarını çevreler.',
    category: 'frames',
    price: 150,
    currency: 'gems',
    rarity: 'mythic',
    badge: 'YENİ',
    grantItems: [{ id: 'frame_dragon_phoenix', name: 'Ejderha ve Anka Çerçevesi', desc: 'Ejderha ve anka motifli profil çerçevesi', qty: 1, category: 'frame', rarity: 'mythic' }],
  },
  {
    id: 'frame_steampunk',
    name: 'Buhar Zırhı Çerçevesi',
    desc: 'Pirinç dişliler ve mavi ışıklarla işlenmiş zırhlı kanatlar.',
    category: 'frames',
    price: 90,
    currency: 'gems',
    rarity: 'legendary',
    badge: 'YENİ',
    grantItems: [{ id: 'frame_steampunk', name: 'Buhar Zırhı Çerçevesi', desc: 'Pirinç ve çelik profil çerçevesi', qty: 1, category: 'frame', rarity: 'legendary' }],
  },

  // --- Name Effects: Animated Nick paketleri (nickStyles.ts) ---
  ...NICK_SHOP_PRODUCTS,

  // --- Boosters ---
  {
    id: 'booster_xp_2x_1h',
    name: '2x XP Güçlendirici (1 Saat)',
    desc: '1 saat boyunca oynadığınız tüm maçlarda 2 kat XP kazandırır.',
    category: 'boosters',
    price: 25,
    currency: 'gems',
    rarity: 'rare',
    grantItems: [{ id: 'booster_xp_2x_1h', name: '2x XP Güçlendirici (1 Saat)', desc: '1 saat 2x XP', qty: 1, category: 'booster', rarity: 'rare' }],
  },
  {
    id: 'booster_xp_2x_24h',
    name: '2x XP Güçlendirici (24 Saat)',
    desc: 'Tam 24 saat boyunca tüm oyunlarda iki kat seviye XP kazancı sağlar.',
    category: 'boosters',
    price: 70,
    currency: 'gems',
    rarity: 'epic',
    badge: 'GÜNLÜK',
    grantItems: [{ id: 'booster_xp_2x_24h', name: '2x XP Güçlendirici (24 Saat)', desc: '24 saat 2x XP', qty: 1, category: 'booster', rarity: 'epic' }],
  },

  // --- Backgrounds ---
  {
    id: 'bg_nebula',
    name: 'Nebula Profil Arka Planı',
    desc: 'Profil sayfanıza derin uzay ve mor galaksi teması uygular.',
    category: 'backgrounds',
    price: 75,
    currency: 'gems',
    rarity: 'legendary',
    grantItems: [{ id: 'bg_nebula', name: 'Nebula Profil Arka Planı', desc: 'Kozmik profil teması', qty: 1, category: 'background', rarity: 'legendary' }],
  },
  {
    id: 'bg_royal_purple',
    name: 'Kraliyet Moru Teması',
    desc: 'Altın yıldızlar ve kraliyet kadifesi profil arka planı.',
    category: 'backgrounds',
    price: 110,
    currency: 'gems',
    rarity: 'mythic',
    grantItems: [{ id: 'bg_royal_purple', name: 'Kraliyet Moru Teması', desc: 'Kraliyet profil teması', qty: 1, category: 'background', rarity: 'mythic' }],
  },

  // --- YENİ: Süreli (30 gün) Kozmetik Koleksiyonu ---
  // NOT: Profil kozmetikleri 30 gün sonra otomatik düşer.
  {
    id: 'frame_ice',
    name: 'Buz Kristal Çerçeve',
    desc: 'Buz mavisi ve mor kristaller avatarının çevresinde parıldar.',
    category: 'frames',
    price: 55,
    currency: 'gems',
    rarity: 'epic',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'frame_ice', name: 'Buz Kristal Çerçeve', desc: 'Seçtiğin süre boyunca aktif buz çerçevesi', qty: 1, category: 'frame', rarity: 'epic' }],
  },
  {
    id: 'frame_emerald',
    name: 'Zümrüt Orman Çerçevesi',
    desc: 'Tropik ormandan ilham alan zümrüt yeşili halka. Seçtiğin süre boyunca aktif.',
    category: 'frames',
    price: 40,
    currency: 'gems',
    rarity: 'rare',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'frame_emerald', name: 'Zümrüt Orman Çerçevesi', desc: 'Seçtiğin süre boyunca aktif zümrüt çerçevesi', qty: 1, category: 'frame', rarity: 'rare' }],
  },
  {
    id: 'frame_violet',
    name: 'Menekşe Astral Çerçeve',
    desc: 'Gece gökyüzünü andıran mor-menekşe astral ışık. Seçtiğin süre boyunca aktif.',
    category: 'frames',
    price: 60,
    currency: 'gems',
    rarity: 'epic',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'frame_violet', name: 'Menekşe Astral Çerçeve', desc: 'Seçtiğin süre boyunca aktif menekşe çerçevesi', qty: 1, category: 'frame', rarity: 'epic' }],
  },
  {
    id: 'bg_sunset',
    name: 'Gün Batımı Teması',
    desc: 'Sıcak turuncu-mor gün batımı profil arka planı. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 65,
    currency: 'gems',
    rarity: 'epic',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_sunset', name: 'Gün Batımı Teması', desc: 'Seçtiğin süre boyunca aktif gün batımı arka planı', qty: 1, category: 'background', rarity: 'epic' }],
  },
  {
    id: 'bg_forest',
    name: 'Orman Sabahı Teması',
    desc: 'Yeşil ve amber orman sabahı profil arka planı. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 50,
    currency: 'gems',
    rarity: 'rare',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_forest', name: 'Orman Sabahı Teması', desc: 'Seçtiğin süre boyunca aktif orman arka planı', qty: 1, category: 'background', rarity: 'rare' }],
  },
  {
    id: 'bg_night_city',
    name: 'Gece Şehri Teması',
    desc: 'Neon panelli gece şehri profil arka planı. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 70,
    currency: 'gems',
    rarity: 'epic',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_night_city', name: 'Gece Şehri Teması', desc: 'Seçtiğin süre boyunca aktif gece şehri arka planı', qty: 1, category: 'background', rarity: 'epic' }],
  },
  {
    id: 'bg_aurora',
    name: 'Kutup Işıkları Teması',
    desc: 'Gökyüzünde dans eden yeşil-mavi kutup ışıkları arka planı. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 80,
    currency: 'gems',
    rarity: 'legendary',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_aurora', name: 'Kutup Işıkları Teması', desc: 'Seçtiğin süre boyunca aktif kutup ışıkları arka planı', qty: 1, category: 'background', rarity: 'legendary' }],
  },
  {
    id: 'bg_volcano',
    name: 'Volkan Gecesi Teması',
    desc: 'Kızıl lav akışları ve kor parçacıklarıyla volkanik gece arka planı. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 85,
    currency: 'gems',
    rarity: 'legendary',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_volcano', name: 'Volkan Gecesi Teması', desc: 'Seçtiğin süre boyunca aktif volkan arka planı', qty: 1, category: 'background', rarity: 'legendary' }],
  },


  // --- YENİ: Çalışan farklı güçlendirici iksirler ---
  {
    id: 'booster_xp_3x_1h',
    name: '3x XP İksiri (1 Saat)',
    desc: '1 saat boyunca oynadığın tüm maçlarda 3 kat XP kazanırsın.',
    category: 'boosters',
    price: 45,
    currency: 'gems',
    rarity: 'epic',
    badge: 'YENİ',
    grantItems: [{ id: 'booster_xp_3x_1h', name: '3x XP İksiri (1 Saat)', desc: '1 saat 3x XP', qty: 1, category: 'booster', rarity: 'epic' }],
  },
  {
    id: 'booster_coin_2x_1h',
    name: '2x Altın İksiri (1 Saat)',
    desc: '1 saat boyunca maçlardan kazanığın tüm Altın 2 katına çıkar.',
    category: 'boosters',
    price: 35,
    currency: 'gems',
    rarity: 'rare',
    badge: 'YENİ',
    grantItems: [{ id: 'booster_coin_2x_1h', name: '2x Altın İksiri (1 Saat)', desc: '1 saat 2x Altın', qty: 1, category: 'booster', rarity: 'rare' }],
  },
  {
    id: 'booster_coin_2x_24h',
    name: '2x Altın İksiri (24 Saat)',
    desc: 'Tam 24 saat boyunca maçlardan kazanığın tüm Altın 2 katına çıkar.',
    category: 'boosters',
    price: 95,
    currency: 'gems',
    rarity: 'legendary',
    badge: 'YENİ',
    grantItems: [{ id: 'booster_coin_2x_24h', name: '2x Altın İksiri (24 Saat)', desc: '24 saat 2x Altın', qty: 1, category: 'booster', rarity: 'legendary' }],
  },

  // --- YENİ: Pro/VIP arayüz temaları (uygulamanın tamamını değiştirir, süreli) ---
  {
    id: 'bg_pro_gold',
    name: 'Pro Altın Kraliyet Teması',
    desc: 'Altın yağmuru ve kraliyet parıltısı: profilin ve uygulamanın tamamı seçtiğin süre boyunca altın kraliyet temasına bürünür.',
    category: 'backgrounds',
    price: 130,
    currency: 'gems',
    rarity: 'mythic',
    badge: 'PRO',
    grantItems: [{ id: 'bg_pro_gold', name: 'Pro Altın Kraliyet Teması', desc: 'Seçtiğin süre boyunca aktif altın kraliyet arayüz teması', qty: 1, category: 'background', rarity: 'mythic' }],
  },
  {
    id: 'bg_vip_neon',
    name: 'VIP Neon Teması',
    desc: 'Siberpunk neon şehir: mor-cyan neon ışıklarla profil ve uygulama arayüzü seçtiğin süre boyunca VIP moduna geçer.',
    category: 'backgrounds',
    price: 100,
    currency: 'gems',
    rarity: 'legendary',
    badge: 'VIP',
    grantItems: [{ id: 'bg_vip_neon', name: 'VIP Neon Teması', desc: 'Seçtiğin süre boyunca aktif neon VIP arayüz teması', qty: 1, category: 'background', rarity: 'legendary' }],
  },
  {
    id: 'bg_galaxy_vip',
    name: 'Galaksi VIP Teması',
    desc: 'Yıldız tozu ve nebula: tüm uygulama arayüzü seçtiğin süre boyunca derin galaksi moru-kuvars VIP temasına döner.',
    category: 'backgrounds',
    price: 120,
    currency: 'gems',
    rarity: 'mythic',
    badge: 'VIP',
    grantItems: [{ id: 'bg_galaxy_vip', name: 'Galaksi VIP Teması', desc: 'Seçtiğin süre boyunca aktif galaksi VIP arayüz teması', qty: 1, category: 'background', rarity: 'mythic' }],
  },
  // --- Kozmik/manzara arka planları (2 tanesi ücretsiz) ---
  {
    id: 'bg_misty_pines',
    name: 'Sisli Çam Ormanı Teması',
    desc: 'Gün doğumunda sisli çam ormanı ve dağ silüetleri. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 60,
    currency: 'gems',
    rarity: 'rare',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_misty_pines', name: 'Sisli Çam Ormanı Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'rare' }],
  },
  {
    id: 'bg_ocean_waves',
    name: 'Turkuaz Dalgalar Teması',
    desc: 'Havadan görünen turkuaz okyanus ve köpüklü dalgalar. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 55,
    currency: 'gems',
    rarity: 'rare',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_ocean_waves', name: 'Turkuaz Dalgalar Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'rare' }],
  },
  {
    id: 'bg_blacksea_coast',
    name: 'Karadeniz Kıyısı Teması',
    desc: 'Yeşil yamaçlar ve gün batımında Karadeniz kıyısı. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 75,
    currency: 'gems',
    rarity: 'epic',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_blacksea_coast', name: 'Karadeniz Kıyısı Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'epic' }],
  },
  {
    id: 'bg_cyber_city',
    name: 'Siber Şehir Teması',
    desc: 'Camgöbeği ve turuncu ışıklı fütüristik gece şehri. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 95,
    currency: 'gems',
    rarity: 'legendary',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_cyber_city', name: 'Siber Şehir Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'legendary' }],
  },
  {
    id: 'bg_warm_waves',
    name: 'Sıcak Dalgalar Teması',
    desc: 'Turuncu, mercan ve sarı akışkan dalgalar. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 50,
    currency: 'gems',
    rarity: 'rare',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_warm_waves', name: 'Sıcak Dalgalar Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'rare' }],
  },
  {
    id: 'bg_lowpoly_peaks',
    name: 'Low-Poly Zirveler Teması',
    desc: 'Mavi ve beyaz geometrik dağ manzarası. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 0,
    currency: 'gems',
    rarity: 'epic',
    badge: 'ÜCRETSİZ',
    grantItems: [{ id: 'bg_lowpoly_peaks', name: 'Low-Poly Zirveler Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'epic' }],
  },
  {
    id: 'bg_desert_dunes',
    name: 'Çöl Kumulları Teması',
    desc: 'Altın saatte yumuşak gölgeli çöl kumulları. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 70,
    currency: 'gems',
    rarity: 'epic',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_desert_dunes', name: 'Çöl Kumulları Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'epic' }],
  },
  {
    id: 'bg_topo_green',
    name: 'Yeşil Harita Teması',
    desc: 'Koyu zeminde yeşil topografik çizgiler. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 0,
    currency: 'gems',
    rarity: 'rare',
    badge: 'ÜCRETSİZ',
    grantItems: [{ id: 'bg_topo_green', name: 'Yeşil Harita Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'rare' }],
  },
  {
    id: 'bg_alpine_snow',
    name: 'Karlı Alpler Teması',
    desc: 'Berrak mavi gökyüzü altında karlı zirveler. Seçtiğin süre boyunca aktif.',
    category: 'backgrounds',
    price: 85,
    currency: 'gems',
    rarity: 'legendary',
    badge: 'SÜRELİ',
    grantItems: [{ id: 'bg_alpine_snow', name: 'Karlı Alpler Teması', desc: 'Seçtiğin süre boyunca aktif arka plan', qty: 1, category: 'background', rarity: 'legendary' }],
  },
];

// -------------------------------------------------------------
// Live Events System Definitions
// -------------------------------------------------------------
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
  rewardItem?: { id: string; name: string; desc: string; qty: number; category: ItemCategory; rarity: ItemRarity };
  endsInHours: number;
}

const BASE_EVENT_DEFINITIONS: GameEvent[] = [
  // --- Daily Events ---
  {
    id: 'daily_5_matches',
    type: 'daily',
    title: 'Günün Savaşçısı',
    desc: 'Günün herhangi bir modunda 5 maç tamamla',
    targetCount: 5,
    metric: 'matches_played',
    rewardCoins: 350,
    rewardGems: 10,
    rewardXp: 40,
    rewardSeasonXp: 60,
    endsInHours: 24,
  },
  {
    id: 'daily_10_correct',
    type: 'daily',
    title: 'Hızlı Zihin',
    desc: 'Toplam 10 soruya doğru cevap ver',
    targetCount: 10,
    metric: 'correct_answers',
    rewardCoins: 250,
    rewardGems: 15,
    rewardXp: 40,
    rewardSeasonXp: 50,
    endsInHours: 24,
  },
  {
    id: 'daily_3_wins',
    type: 'daily',
    title: 'Galibiyet Serisi',
    desc: 'Bugün en az 3 maç kazan',
    targetCount: 3,
    metric: 'wins',
    rewardCoins: 500,
    rewardGems: 20,
    rewardXp: 60,
    rewardSeasonXp: 80,
    rewardItem: { id: 'chest_wood', name: 'Ahşap Sandık', desc: 'Gümüş anahtar ile açılır', qty: 1, category: 'chest', rarity: 'common' },
    endsInHours: 24,
  },
  {
    id: 'daily_streak_5',
    type: 'daily',
    title: 'Kusursuz Seri',
    desc: 'Arka arkaya 5 doğru cevap ver',
    targetCount: 5,
    metric: 'streak',
    rewardCoins: 400,
    rewardGems: 20,
    rewardXp: 60,
    rewardSeasonXp: 70,
    rewardItem: { id: 'key_silver', name: 'Gümüş Anahtar', desc: 'Sandıkları açar', qty: 1, category: 'key', rarity: 'rare' },
    endsInHours: 24,
  },

  // --- Weekly Events ---
  {
    id: 'weekly_league_cup',
    type: 'weekly',
    title: 'Haftalık Lig Kupası',
    desc: 'Haftalık Pro Lig mücadelesinde 15 maç tamamla',
    targetCount: 15,
    metric: 'matches_played',
    rewardCoins: 2000,
    rewardGems: 50,
    rewardXp: 150,
    rewardSeasonXp: 200,
    rewardItem: { id: 'chest_silver', name: 'Gümüş Sandık', desc: 'Gümüş anahtar ile açılır', qty: 1, category: 'chest', rarity: 'rare' },
    endsInHours: 168,
  },
  {
    id: 'weekly_100_correct',
    type: 'weekly',
    title: 'Bilgi Maratonu 100',
    desc: 'Hafta boyunca 100 soruya doğru cevap ver',
    targetCount: 100,
    metric: 'correct_answers',
    rewardCoins: 3000,
    rewardGems: 80,
    rewardXp: 200,
    rewardSeasonXp: 300,
    rewardItem: { id: 'key_gold', name: 'Altın Anahtar', desc: 'Altın sandıkları açar', qty: 1, category: 'key', rarity: 'epic' },
    endsInHours: 168,
  },
  {
    id: 'weekly_20_wins',
    type: 'weekly',
    title: 'Haftalık Zirve',
    desc: 'Hafta boyunca 20 maç kazanarak gücünü göster',
    targetCount: 20,
    metric: 'wins',
    rewardCoins: 4500,
    rewardGems: 120,
    rewardXp: 250,
    rewardSeasonXp: 400,
    rewardItem: { id: 'chest_gold', name: 'Altın Sandık', desc: 'Altın anahtar ile açılır', qty: 1, category: 'chest', rarity: 'epic' },
    endsInHours: 168,
  },

  // --- Special Events ---
  {
    id: 'special_treasure_hunt',
    type: 'special',
    title: 'Büyük Hazine Avı',
    desc: 'Özel etkinlikte toplam 10 galibiyet elde ederek efsanevi hazineyi aç!',
    targetCount: 10,
    metric: 'wins',
    rewardCoins: 5000,
    rewardGems: 150,
    rewardXp: 300,
    rewardSeasonXp: 500,
    rewardItem: { id: 'chest_legendary', name: 'Efsanevi Sandık', desc: 'Elmas anahtar ile açılır', qty: 1, category: 'chest', rarity: 'mythic' },
    endsInHours: 72,
  },
  {
    id: 'special_weekend_cup',
    type: 'special',
    title: 'Hafta Sonu Kupası',
    desc: 'Hafta sonu boyunca 25 maç tamamlayarak Elmas Anahtarı kap!',
    targetCount: 25,
    metric: 'matches_played',
    rewardCoins: 4000,
    rewardGems: 100,
    rewardXp: 250,
    rewardSeasonXp: 350,
    rewardItem: { id: 'key_diamond', name: 'Elmas Anahtar', desc: 'Efsanevi sandıkları açar', qty: 1, category: 'key', rarity: 'legendary' },
    endsInHours: 48,
  },
];

export const EVENT_DEFINITIONS = BASE_EVENT_DEFINITIONS.map(event => ({
  ...event, rewardCoins: event.rewardCoins + event.rewardGems * 10, rewardGems: 0,
}));

export interface DailyChallengeConfig {
  dayNumber: number; // 1 to 7
  totalQuestions: number;
  requiredCorrect: number;
  rewardXp: number;
  rewardCoins: number;
  rewardGems: number;
  rewardChest?: string;
  description: string;
}

export function getDailyChallengeConfig(streakDay: number = 1): DailyChallengeConfig {
  const safeStreak = Math.max(1, streakDay);
  const dayNumber = ((safeStreak - 1) % 7) + 1;

  let totalQuestions = 5;
  let requiredCorrect = 3;

  if (dayNumber === 1) {
    totalQuestions = 5;
    requiredCorrect = 3;
  } else if (dayNumber === 2) {
    totalQuestions = 5;
    requiredCorrect = 4;
  } else if (dayNumber === 3) {
    totalQuestions = 6;
    requiredCorrect = 5;
  } else if (dayNumber === 4) {
    totalQuestions = 7;
    requiredCorrect = 6;
  } else if (dayNumber === 5) {
    totalQuestions = 8;
    requiredCorrect = 7;
  } else if (dayNumber === 6) {
    totalQuestions = 9;
    requiredCorrect = 8;
  } else {
    totalQuestions = 10;
    requiredCorrect = 9;
  }

  // Mütevazı XP: 40..100 (seviye 1 için 500 XP gerekir)
  const rewardXp = 30 + dayNumber * 10;
  const rewardCoins = 90 + dayNumber * 70;
  const rewardGems = 0;
  // Hediye kutusu yalnızca 7 günlük serinin tamamlanmasında verilir (boş yere görünmez)
  const rewardChest = dayNumber === 7 ? 'gift_box' : undefined;

  return {
    dayNumber,
    totalQuestions,
    requiredCorrect,
    rewardXp,
    rewardCoins,
    rewardGems,
    rewardChest,
    description: `${totalQuestions} soruda en az ${requiredCorrect} doğru yap`,
  };
}

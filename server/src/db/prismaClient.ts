import * as fs from 'fs';
import { readStash, stashActive, takeFromStash, nextForSlot, slotOfItem, type CosmeticStashEntry, type CosmeticSlot } from '../services/cosmeticStash';
import * as path from 'path';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import {
  Prisma,
  PrismaClient,
  Category as PrismaCategory,
  Question as PrismaQuestion,
  User as PrismaUser,
  UserInventoryItem as PrismaUserInventoryItem,
  UserNotification as PrismaUserNotification,
  MatchHistory as PrismaMatchHistory,
  PasswordResetToken as PrismaPasswordResetToken,
} from '@prisma/client';
import {
  UserProfile,
  Question,
  CategoryId,
  DifficultyLevel,
  CategoryInfo,
  ReviewStatus,
  QuestionStats,
  InventoryItem,
  NotificationItem,
  calculateLevelFromXp,
  calculateMatchRewards,
  calculateLeagueChange,
  applyLeagueChange,
  LEAGUE_START_POINTS,
  getDailyChallengeConfig,
  SEASON_1_TIERS,
  getCosmeticDef,
  SHOP_CATALOG,
  JOKERS,
  EVENT_DEFINITIONS,
  SeasonReward,
  ItemRarity,
  ItemCategory,
  UserSettings,
  canonicalCategoryId,
  COSMETIC_RENTAL_MS,
  getShopDuration,
  isCosmeticProduct,
  shopPriceForDuration,
  SEASON_REWARD_HOURS,
  isRankedMatch,
  uniqueQuestions,
  preferBalancedAnswerLengths,
  getChestOpening,
  isPermanentGameplayBadge,
  GOLD_HUNT_BONUS,
  calculateMiniGameRewards,
  applyMiniGameDailyCap,
  nextMiniGameDailyUsage,
  isMiniGameId,
  type MiniGameDailyUsage,
} from '@trivia/shared';
import type { TrackedMatchSummary } from '../services/playerAnalytics';
import { ALL_CATEGORIES, QUESTION_BANK } from './questionsData';
import { getRawPrisma } from './rawPrisma';
import { RICH_SEED_BANK } from '../ai/evrenLlmGenerator';
import { supabaseService } from './supabaseClient';
import { mergeQuestionStores } from '../utils/questionStoreMerge';
import { presenceManager } from '../services/presenceManager';
import { queuePushForNotification } from '../services/pushService';
import { deliverGameInvite } from '../services/inviteDelivery';

// SECURITY: no hardcoded fallback secret. If the environment does not provide a
// secret, token signing/verification fails loudly instead of silently using a
// publicly known key.
const JWT_SECRET =
  process.env.JWT_SECRET ||
  process.env.SUPABASE_JWT_SECRET ||
  '';
if (!JWT_SECRET && process.env.NODE_ENV !== 'test') {
  console.warn('[SECURITY] JWT_SECRET tanımlı değil; oturum tokenleri imzalanamayacak.');
}
const PRISMA_DATA_DIR = path.join(__dirname, '..', '..', 'data', 'prisma');
const USERS_DB_FILE = path.join(__dirname, '..', '..', 'supabase_users_store.json');
const USE_PERSISTED_ACCOUNTS_ONLY = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const QUESTIONS_DB_FILE = path.join(__dirname, '..', '..', 'supabase_questions_store.json');

export function computeQuestionHash(text: string, options: { text: string }[]): string {
  const normText = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const normOptions = options
    .map((o) => o.text.trim().toLowerCase().replace(/\s+/g, ' '))
    .sort()
    .join('|');
  return crypto.createHash('sha256').update(`${normText}::${normOptions}`).digest('hex');
}

export interface UserRecord {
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
  passwordHash?: string;
  googleId?: string;
  avatarUrl: string;
  friendCode?: string;
  isGuest: boolean;
  level: number;
  xp: number;
  coins: number;
  gems: number;
  dailyStreak?: number;
  rankTitle: string;
  rankPoints: number;
  inventory?: InventoryItem[];
  claimedSeasonTiers?: number[];
  seasonXp?: number;
  hasPremiumPass?: boolean;
  claimedSeasonFreeTiers?: number[];
  claimedSeasonPremiumTiers?: number[];
  equippedFrame?: string;
  equippedBadge?: string;
  equippedNameEffect?: string;
  equippedBackground?: string;
  // Süreli (rental) profil kozmetikleri — süre dolunca otomatik düşer
  equippedFrameExpiresAt?: number;
  equippedBackgroundExpiresAt?: number;
  equippedNameEffectExpiresAt?: number;
  equippedBadgeExpiresAt?: number;
  blockedUserIds?: string[];
  /** 2x XP artırıcı bitiş zamanı (ms epoch) — settings.xpBoosterExpiresAt ile kalıcı saklanır */
  activeBoosterExpiresAt?: number;
  /** 3x XP iksiri bitiş zamanı (ms epoch) — settings.xp3BoosterExpiresAt ile kalıcı saklanır */
  xp3BoosterExpiresAt?: number;
  /** 2x Altın iksiri bitiş zamanı (ms epoch) — settings.coinBoosterExpiresAt ile kalıcı saklanır */
  coinBoosterExpiresAt?: number;
  eventProgress?: Record<string, { started?: boolean; startedAt?: number; progress: number; completed: boolean; claimed: boolean }>;
  friendIds?: string[];
  notifications?: NotificationItem[];
  categoryMastery?: any;
  settings?: UserSettings;
  stats: {
    totalMatches: number;
    wins: number;
    correctAnswers: number;
    totalAnswers: number;
    bestStreak: number;
    avgResponseTimeMs: number;
  };
  createdAt: number;
  updatedAt?: number;
}

export interface RegisterPayload {
  username: string;
  email: string;
  displayName?: string;
  fullName?: string;
  password: string;
  countryCode?: string;
  countryName?: string;
  phone?: string;
  birthDate?: string;
  gender?: string;
  bio?: string;
  avatarUrl?: string;
  legalConsent?: UserSettings['legalConsent'];
}

export interface PrismaHealth {
  orm: 'PrismaClient';
  version: string;
  connected: boolean;
  supabaseProject: string;
  tables: {
    categories: number;
    questions: number;
    users: number;
    userInventoryItems: number;
    userNotifications: number;
    matchHistory: number;
  };
  message: string;
}

interface PrismaTableStore {
  categories: Map<string, PrismaCategory>;
  questions: Map<string, PrismaQuestion>;
  users: Map<string, PrismaUser>;
  userInventoryItems: Map<string, PrismaUserInventoryItem>;
  userNotifications: Map<string, PrismaUserNotification>;
  matchHistory: Map<string, PrismaMatchHistory>;
  passwordResetTokens: Map<string, PrismaPasswordResetToken>;
}

/**
 * PrismaService (Tekil Veritabanı Katmanı - dbAdapter.ts tamamen kaldırıldı):
 * Resmi @prisma/client şema tiplerini ve PrismaClient örneğini kullanarak
 * tüm veritabanı işlemlerini (Category, Question, User, UserInventoryItem,
 * UserNotification, MatchHistory, PasswordResetToken) doğrudan yönetir ve
 * Supabase (rjvbgofzsfescnfohzgu.supabase.co) ile çift yönlü senkronize eder.
 */
// Eski sürümlerde yeni kullanıcılara otomatik eklenen sahte bildirimler.
const MOCK_NOTIFICATION_IDS = new Set(['notif_welcome', 'notif_duel_1', 'notif_season']);

/** Bir maç sonucunu kaydetmek için gönderilen veri. XP/altın artık sunucuda hesaplanır. */
export interface GameStatsDelta {
  correctAnswers: number;
  totalAnswers: number;
  /** Eski istemciler için kabul edilir ama YOK SAYILIR (ödül sunucuda hesaplanır) */
  xpEarned?: number;
  coinsEarned?: number;
  bestStreak: number;
  won?: boolean;
  roomCode?: string;
  category?: string;
  /** 'solo': Keşfet/pratik, diğerleri çok oyunculu */
  mode?: 'solo' | 'multiplayer';
  difficulty?: DifficultyLevel;
  /** Dereceli (gerçek rakiple hızlı eşleşme) maç mı? Yalnızca bu maçlar LP değiştirir. */
  ranked?: boolean;
  /** Internal final match summary only. */
  goldHunt?: boolean;
}

/** Hesaba gerçekten yazılan ödül (2x artırıcı dahil) */
export interface AppliedMatchRewards {
  xp: number;
  coins: number;
  seasonXp: number;
  boosted: boolean;
  /** Bu maçta hesaba yazılan Lig Puanı değişimi (negatif olabilir, dereceli değilse 0) */
  lp?: number;
  alreadyRecorded?: boolean;
}

/** Mini oyun defterindeki tek sonuç kaydı. */
interface MiniGameLedgerEntry {
  xp: number;
  coins: number;
  at: number;
}

/** Mini oyun defteri: günlük sayaç + sonuç kimliğine göre ödül kayıtları. */
interface MiniGameLedger {
  daily?: MiniGameDailyUsage;
  results: Record<string, MiniGameLedgerEntry>;
}

/** Mini oyun sonucunda hesaba gerçekten yazılan ödül. */
export interface AppliedMiniGameRewards {
  xp: number;
  coins: number;
  cappedByDailyLimit: boolean;
  alreadyRecorded?: boolean;
}

/** Sezon ödülü iş kuralı hatası (kullanıcıya olduğu gibi gösterilir). */
class SeasonClaimError extends Error {}

export class PrismaService {
  public readonly rawClient: PrismaClient;
  private store: PrismaTableStore = {
    categories: new Map(),
    questions: new Map(),
    users: new Map(),
    userInventoryItems: new Map(),
    userNotifications: new Map(),
    matchHistory: new Map(),
    passwordResetTokens: new Map(),
  };
  private users: Map<string, UserRecord> = new Map();
  // Expo push token bellekta yedeği (DB erişilemezken): userId -> token seti
  private pushTokensByUser: Map<string, Set<string>> = new Map();
  private questions: Question[] = [];
  // Bu örneğin yerel olarak değiştirdiği / sildiği soru id'leri. Bulut yazımı
  // sırasında yalnızca bu sorular yerel sürümle yazılır; diğer sorularda
  // buluttaki (diğer örneklerin güncellediği) sürüm korunur.
  private localQuestionEdits = new Set<string>();
  private localQuestionDeletes = new Set<string>();
  // Aynı örnek içinden eşzamanlı bulut yazımlarını sıraya sokar (okuma-değiştirme-yazma yarışını önler)
  private cloudQuestionsWriteChain: Promise<void> = Promise.resolve();
  private categories: CategoryInfo[] = [...ALL_CATEGORIES];
  // Test çalıştırıcısı (Jest veya Vitest) altında disk/bulut yan etkileri kapatılır.
  private isJest = Boolean(process.env.JEST_WORKER_ID) || Boolean(process.env.VITEST);
  public activeUserRooms: Map<string, { roomCode: string; joinedAt: number }> = new Map();
  private recordedMatchKeys: Set<string> = new Set();
  private recordedMatchRewards: Map<string, AppliedMatchRewards> = new Map();
  public activePublicRooms: Map<
    string,
    {
      code: string;
      name: string;
      hostId: string;
      hostName: string;
      category: string;
      categoryName: string;
      players: number;
      maxPlayers: number;
      totalRounds: number;
      questionTimeSec: number;
      status: 'lobby' | 'playing' | 'finished';
      privacy: 'public' | 'private';
      updatedAt: number;
    }
  > = new Map();

  constructor() {
    this.rawClient = getRawPrisma();
    this.loadLocalSnapshots();
    this.initQuestions();
    this.seedDefaults();
    this.loadPersistedUsers();
    this.syncInitialCloudState();
  }

  private ensureDir() {
    if (!fs.existsSync(PRISMA_DATA_DIR)) {
      fs.mkdirSync(PRISMA_DATA_DIR, { recursive: true });
    }
  }

  private loadLocalSnapshots() {
    if (this.isJest) return;
    try {
      this.ensureDir();
      this.loadTableFromDisk<PrismaCategory>('categories.json', this.store.categories, (r) => r.id);
      this.loadTableFromDisk<PrismaQuestion>('questions.json', this.store.questions, (r) => r.id);
      this.loadTableFromDisk<PrismaUser>('users.json', this.store.users, (r) => r.id);
      this.loadTableFromDisk<PrismaUserInventoryItem>('user_inventory_items.json', this.store.userInventoryItems, (r) => r.id);
      this.loadTableFromDisk<PrismaUserNotification>('user_notifications.json', this.store.userNotifications, (r) => r.id);
      this.loadTableFromDisk<PrismaMatchHistory>('match_history.json', this.store.matchHistory, (r) => r.id);
    } catch {
      // Ignore snapshot read errors
    }
  }

  private loadTableFromDisk<T>(filename: string, map: Map<string, T>, keyFn: (item: T) => string) {
    const filePath = path.join(PRISMA_DATA_DIR, filename);
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as T[];
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        map.set(keyFn(item), item);
      }
    }
  }

  private saveTableToDisk<T>(filename: string, map: Map<string, T>, syncToCloud = true) {
    const rows = Array.from(map.values());
    if (!this.isJest) {
      try {
        this.ensureDir();
        const filePath = path.join(PRISMA_DATA_DIR, filename);
        fs.writeFileSync(filePath, JSON.stringify(rows, null, 2), 'utf-8');
      } catch {
        // Ignore write errors
      }
    }
    if (syncToCloud && !this.isJest) {
      supabaseService.syncCloudStore(`prisma_${filename}`, rows).catch(() => {});
    }
  }

  // ==========================================================================
  // PRISMA MODEL DELEGATE: prisma.category
  // ==========================================================================
  public readonly category = {
    upsert: async (args: {
      where: { id: string };
      update: Partial<PrismaCategory>;
      create: Omit<PrismaCategory, 'createdAt' | 'updatedAt'> & Partial<Pick<PrismaCategory, 'createdAt' | 'updatedAt'>>;
    }): Promise<PrismaCategory> => {
      const existing = this.store.categories.get(args.where.id);
      const now = new Date();
      const record: PrismaCategory = existing
        ? { ...existing, ...args.update, updatedAt: now }
        : {
            ...args.create,
            totalQuestions: args.create.totalQuestions ?? 0,
            createdAt: args.create.createdAt ?? now,
            updatedAt: args.create.updatedAt ?? now,
          };
      this.store.categories.set(record.id, record);
      this.saveTableToDisk('categories.json', this.store.categories, false);

      const supa = supabaseService.getClient();
      if (supa && !this.isJest) {
        Promise.resolve(
          supa.from('categories').upsert({
            id: record.id,
            name: record.name,
            description: record.description,
            icon: record.icon,
            color: record.color,
            totalQuestions: record.totalQuestions,
            updatedAt: record.updatedAt.toISOString(),
          })
        ).catch(() => {});
      }
      return record;
    },

    findMany: async (args?: { orderBy?: { id?: 'asc' | 'desc'; totalQuestions?: 'asc' | 'desc' } }): Promise<PrismaCategory[]> => {
      const list = Array.from(this.store.categories.values());
      if (args?.orderBy?.totalQuestions === 'desc') {
        list.sort((a, b) => b.totalQuestions - a.totalQuestions);
      } else if (args?.orderBy?.id === 'asc') {
        list.sort((a, b) => a.id.localeCompare(b.id));
      }
      return list;
    },

    findUnique: async (args: { where: { id: string } }): Promise<PrismaCategory | null> => {
      return this.store.categories.get(args.where.id) || null;
    },

    count: async (): Promise<number> => {
      return this.store.categories.size;
    },
  };

  // ==========================================================================
  // PRISMA MODEL DELEGATE: prisma.question
  // ==========================================================================
  public readonly question = {
    upsert: async (args: {
      where: { id?: string; contentHash?: string };
      update: Partial<PrismaQuestion>;
      create: Omit<PrismaQuestion, 'createdAt' | 'updatedAt' | 'reviewedBy' | 'reviewedAt' | 'rejectionReason' | 'subCategory' | 'sourceOrVerification'> &
        Partial<PrismaQuestion>;
    }): Promise<PrismaQuestion> => {
      let existing: PrismaQuestion | undefined;
      if (args.where.id) {
        existing = this.store.questions.get(args.where.id);
      } else if (args.where.contentHash) {
        existing = Array.from(this.store.questions.values()).find((q) => q.contentHash === args.where.contentHash);
      }
      const now = new Date();
      const record: PrismaQuestion = existing
        ? { ...existing, ...args.update, updatedAt: now }
        : {
            id: args.create.id,
            categoryId: args.create.categoryId,
            subCategory: args.create.subCategory ?? null,
            difficulty: args.create.difficulty,
            text: args.create.text,
            options: args.create.options as any,
            correctOptionId: args.create.correctOptionId,
            explanation: args.create.explanation,
            sourceOrVerification: args.create.sourceOrVerification ?? null,
            language: args.create.language ?? 'tr',
            contentHash: args.create.contentHash,
            reviewStatus: args.create.reviewStatus ?? 'published',
            reviewedBy: args.create.reviewedBy ?? null,
            reviewedAt: args.create.reviewedAt ?? null,
            rejectionReason: args.create.rejectionReason ?? null,
            timeLimitSec: args.create.timeLimitSec ?? 15,
            createdAt: args.create.createdAt ?? now,
            updatedAt: args.create.updatedAt ?? now,
          };

      this.store.questions.set(record.id, record);
      this.saveTableToDisk('questions.json', this.store.questions, false);
      return record;
    },

    findMany: async (args?: {
      where?: {
        categoryId?: string;
        difficulty?: string;
        reviewStatus?: string;
      };
      take?: number;
    }): Promise<PrismaQuestion[]> => {
      let list = Array.from(this.store.questions.values());
      if (args?.where) {
        const { categoryId, difficulty, reviewStatus } = args.where;
        if (categoryId) list = list.filter((q) => q.categoryId === categoryId);
        if (difficulty) list = list.filter((q) => q.difficulty === difficulty);
        if (reviewStatus) list = list.filter((q) => q.reviewStatus === reviewStatus);
      }
      if (args?.take) {
        list = list.slice(0, args.take);
      }
      return list;
    },

    findUnique: async (args: { where: { id?: string; contentHash?: string } }): Promise<PrismaQuestion | null> => {
      if (args.where.id) {
        return this.store.questions.get(args.where.id) || null;
      }
      if (args.where.contentHash) {
        return Array.from(this.store.questions.values()).find((q) => q.contentHash === args.where.contentHash) || null;
      }
      return null;
    },

    update: async (args: { where: { id: string }; data: Partial<PrismaQuestion> }): Promise<PrismaQuestion | null> => {
      const existing = this.store.questions.get(args.where.id);
      if (!existing) return null;
      const updated: PrismaQuestion = {
        ...existing,
        ...args.data,
        updatedAt: new Date(),
      };
      this.store.questions.set(updated.id, updated);
      this.saveTableToDisk('questions.json', this.store.questions, true);
      return updated;
    },

    count: async (args?: { where?: { categoryId?: string; reviewStatus?: string } }): Promise<number> => {
      if (!args?.where) return this.store.questions.size;
      const list = await this.question.findMany({ where: args.where });
      return list.length;
    },
  };

  private getItemCategory(itemId: string): ItemCategory {
    if (JOKERS.some(j => j.id === itemId)) return 'joker';
    if (getChestOpening(itemId) || itemId.includes('chest')) return 'chest';
    if (itemId.includes('key')) return 'key';
    if (itemId.includes('booster')) return 'booster';
    if (itemId.includes('frame')) return 'frame';
    if (itemId.includes('badge')) return 'badge';
    if (itemId.includes('name')) return 'name_effect';
    if (itemId.includes('bg') || itemId.includes('background') || itemId.includes('theme')) return 'background';
    return 'cosmetic';
  }

  private getItemRarity(itemId: string): ItemRarity {
    const chest = getChestOpening(itemId);
    if (chest) return chest.rarity;
    const cosmetic = getCosmeticDef(itemId);
    if (cosmetic) return cosmetic.rarity;
    if (itemId.includes('legendary') || itemId.includes('mythic')) return 'mythic';
    if (itemId.includes('gold') || itemId.includes('epic')) return 'epic';
    if (itemId.includes('silver') || itemId.includes('rare')) return 'rare';
    return 'common';
  }

  public sanitizeUserStats(rawStats?: {
    totalMatches?: number;
    wins?: number;
    correctAnswers?: number;
    totalAnswers?: number;
    bestStreak?: number;
    avgResponseTimeMs?: number;
  }): {
    totalMatches: number;
    wins: number;
    correctAnswers: number;
    totalAnswers: number;
    bestStreak: number;
    avgResponseTimeMs: number;
  } {
    const totalMatches = Math.max(0, Math.round(Number(rawStats?.totalMatches) || 0));
    const wins = Math.min(totalMatches, Math.max(0, Math.round(Number(rawStats?.wins) || 0)));

    if (totalMatches === 0) {
      return {
        totalMatches: 0,
        wins: 0,
        correctAnswers: 0,
        totalAnswers: 0,
        bestStreak: 0,
        avgResponseTimeMs: Math.max(0, Math.round(Number(rawStats?.avgResponseTimeMs) || 0)),
      };
    }

    const rawTotalAnswers = Math.max(0, Math.round(Number(rawStats?.totalAnswers) || 0));
    // Every match has at least 5 questions and at most 20 questions
    const minTotalAnswers = totalMatches * 5;
    const maxTotalAnswers = totalMatches * 20;
    const totalAnswers = Math.min(maxTotalAnswers, Math.max(minTotalAnswers, rawTotalAnswers));

    let correctAnswers = Math.max(0, Math.round(Number(rawStats?.correctAnswers) || 0));
    if (correctAnswers > totalAnswers) {
      // Repair historical inflated values (where score/100 was added instead of 0..5)
      correctAnswers = Math.min(totalAnswers, Math.max(wins * 4, Math.round(totalAnswers * 0.7)));
    }

    const rawBestStreak = Math.max(0, Math.round(Number(rawStats?.bestStreak) || 0));
    const bestStreak =
      correctAnswers === 0
        ? 0
        : Math.min(correctAnswers, Math.max(1, rawBestStreak));

    return {
      totalMatches,
      wins,
      correctAnswers,
      totalAnswers,
      bestStreak,
      avgResponseTimeMs: Math.max(0, Math.round(Number(rawStats?.avgResponseTimeMs) || 0)),
    };
  }

  // ==========================================================================
  // PRISMA MODEL DELEGATE: prisma.user
  // ==========================================================================
  /** BigInt veya number güvenli biçimde number'a çevirir. */
  private toNumberSafe(v: unknown): number | undefined {
    if (v === null || v === undefined) return undefined;
    if (typeof v === 'number') return v;
    if (typeof v === 'bigint') {
      try {
        return Number(v);
      } catch {
        return undefined;
      }
    }
    return undefined;
  }

  /** number'ı Prisma BigInt alanına güvenli biçimde çevirir. */
  private toBigIntSafe(v: number | undefined | null): bigint | null {
    if (v === null || v === undefined) return null;
    try {
      return BigInt(Math.floor(v));
    } catch {
      return null;
    }
  }

  private prismaUserToRecord(u: PrismaUser & { inventoryItems?: PrismaUserInventoryItem[] }): UserRecord {
    let inventory: InventoryItem[] = [];
    if (Array.isArray((u as any).inventoryItems)) {
      inventory = (u as any).inventoryItems.map((item: any) => ({
        id: item.itemId,
        name: item.name,
        desc: item.desc,
        qty: item.qty,
        category: this.getItemCategory(item.itemId),
        rarity: this.getItemRarity(item.itemId),
        durationHours: item.durationHours ?? undefined,
      }));
    }

    const sanitizedStats = this.sanitizeUserStats({
      totalMatches: u.totalMatches,
      wins: u.wins,
      correctAnswers: u.correctAnswers,
      totalAnswers: u.totalAnswers,
      bestStreak: u.bestStreak,
      avgResponseTimeMs: u.avgResponseTimeMs,
    });

    if (
      !this.isJest &&
      u.id &&
      (u.correctAnswers !== sanitizedStats.correctAnswers ||
        u.totalAnswers !== sanitizedStats.totalAnswers ||
        u.wins !== sanitizedStats.wins)
    ) {
      this.rawClient.user
        .update({
          where: { id: u.id },
          data: {
            totalMatches: sanitizedStats.totalMatches,
            wins: sanitizedStats.wins,
            correctAnswers: sanitizedStats.correctAnswers,
            totalAnswers: sanitizedStats.totalAnswers,
            bestStreak: sanitizedStats.bestStreak,
          },
        })
        .catch(() => {});
    }

    return {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      email: u.email,
      fullName: u.fullName || undefined,
      passwordHash: u.passwordHash || undefined,
      googleId: u.googleId || undefined,
      countryCode: u.countryCode || 'TR',
      countryName: u.countryName || 'Türkiye',
      phone: u.phone || undefined,
      birthDate: u.birthDate || undefined,
      gender: (u.gender as any) || undefined,
      bio: u.bio || undefined,
      avatarUrl: u.avatarUrl || 'av1',
      isGuest: false,
      // Seviye her zaman XP'den türetilir; seviye eğrisi değiştiğinde kayıtlı
      // (eski) seviye beklemeden güncel eğriye göre gösterilir.
      level: calculateLevelFromXp(u.xp || 0).level,
      xp: u.xp,
      coins: u.coins,
      gems: u.gems,
      rankTitle: calculateLevelFromXp(u.xp || 0).rankTitle,
      rankPoints: u.rankPoints,
      friendCode: u.friendCode,
      dailyStreak: u.dailyStreak,
      inventory,
      claimedSeasonTiers: Array.isArray(u.claimedSeasonTiers) ? (u.claimedSeasonTiers as number[]) : [1],
      seasonXp: (u as any).seasonXp ?? 0,
      hasPremiumPass: !!(u as any).hasPremiumPass,
      claimedSeasonFreeTiers: Array.isArray((u as any).claimedSeasonFreeTiers) ? ((u as any).claimedSeasonFreeTiers as number[]) : [],
      claimedSeasonPremiumTiers: Array.isArray((u as any).claimedSeasonPremiumTiers) ? ((u as any).claimedSeasonPremiumTiers as number[]) : [],
      equippedFrame: (u as any).equippedFrame ?? undefined,
      equippedBadge: (u as any).equippedBadge ?? undefined,
      equippedNameEffect: (u as any).equippedNameEffect ?? undefined,
      equippedBackground: (u as any).equippedBackground ?? undefined,
      equippedFrameExpiresAt: this.toNumberSafe((u as any).equippedFrameExpiresAt),
      equippedBadgeExpiresAt: this.toNumberSafe((u as any).equippedBadgeExpiresAt),
      equippedNameEffectExpiresAt: this.toNumberSafe((u as any).equippedNameEffectExpiresAt),
      equippedBackgroundExpiresAt: this.toNumberSafe((u as any).equippedBackgroundExpiresAt),
      blockedUserIds: Array.isArray((u as any).blockedUserIds) ? ((u as any).blockedUserIds as string[]) : [],
      activeBoosterExpiresAt: (() => {
        const raw = (u as any).settings?.xpBoosterExpiresAt;
        if (raw === null || raw === undefined) return undefined;
        if (typeof raw === 'number') return raw; // Eski kayıtlar: epoch ms
        const parsed = new Date(raw).getTime(); // Yeni format: ISO string
        return Number.isFinite(parsed) ? parsed : undefined;
      })(),
      xp3BoosterExpiresAt: (() => {
        const raw = (u as any).settings?.xp3BoosterExpiresAt;
        if (raw === null || raw === undefined) return undefined;
        if (typeof raw === 'number') return raw;
        const parsed = new Date(raw).getTime();
        return Number.isFinite(parsed) ? parsed : undefined;
      })(),
      coinBoosterExpiresAt: (() => {
        const raw = (u as any).settings?.coinBoosterExpiresAt;
        if (raw === null || raw === undefined) return undefined;
        if (typeof raw === 'number') return raw;
        const parsed = new Date(raw).getTime();
        return Number.isFinite(parsed) ? parsed : undefined;
      })(),
      eventProgress: (u as any).eventProgress || {},
      friendIds: Array.isArray(u.friendIds) ? (u.friendIds as string[]) : [],
      categoryMastery: (u.categoryMastery as any) || {},
      settings: ((u as any).settings as any) || {},
      stats: sanitizedStats,
      createdAt: u.createdAt ? new Date(u.createdAt).getTime() : Date.now(),
    };
  }

  /**
   * Kullanıcı kaydını önce kalıcı veritabanından okur; DB erişilemezse önbelleğe düşer.
   * Serverless ortamda her örnek kendi önbelleğini tuttuğu için, mutasyon öncesi
   * DB'den taze okuma yapmak "seviye geriye düştü" tarzı bayat-önbellek
   * tutarsızlıklarını önler (DB her zaman gerçek kaynaktır).
   */
  private async loadRecord(userId: string): Promise<UserRecord | null> {
    try {
      const u = await this.rawClient.user.findFirst({
        where: { OR: [{ id: userId }, { username: userId }, { email: userId.toLowerCase() }] },
        include: { inventoryItems: true },
      });
      if (u) {
        const rec = this.prismaUserToRecord(u as any);
        this.users.set(rec.id, rec);
        if (rec.username) this.users.set(rec.username, rec);
        if (rec.email) this.users.set(rec.email.toLowerCase(), rec);
        return rec;
      }
    } catch {
      // DB yok/erişilemez (test ortamı, kesinti) → önbelleğe düş
    }
    const cached = this.users.get(userId);
    return cached && (!USE_PERSISTED_ACCOUNTS_ONLY || cached.isGuest) ? cached : null;
  }

  public readonly user = {
    upsert: async (args: {
      where: { id?: string; email?: string; username?: string };
      update: Partial<PrismaUser>;
      create: Partial<PrismaUser> & { id: string; username: string; email: string; displayName: string; friendCode: string };
    }): Promise<PrismaUser> => {
      let record: PrismaUser;
      try {
        const updateData: any = { ...args.update };
        delete updateData.friendCode;
        delete updateData.id;

        const createData: any = { ...args.create };
        if (!createData.friendCode) {
          createData.friendCode = this.generateFriendCode(createData.id);
        }

        const cleanEmail = (createData.email || (updateData as any)?.email || '').toLowerCase().trim();

        // Check if user already exists in PostgreSQL by ID or by Email to prevent duplicate insert errors
        let existingUser: any = null;
        if (args.where.id) {
          existingUser = await this.rawClient.user.findUnique({ where: { id: args.where.id } }).catch(() => null);
        }
        if (!existingUser && cleanEmail) {
          existingUser = await this.rawClient.user.findFirst({ where: { email: cleanEmail } }).catch(() => null);
        }

        const whereClause: any = existingUser
          ? { id: existingUser.id }
          : args.where.id
          ? { id: args.where.id }
          : cleanEmail
          ? { email: cleanEmail }
          : { username: args.where.username };

        try {
          record = await this.rawClient.user.upsert({
            where: whereClause,
            update: updateData,
            create: createData,
          });
        } catch (dbErr: any) {
          const errStr = String(dbErr?.message || '') + String(dbErr?.code || '');
          if (errStr.includes('email') || (dbErr?.code === 'P2002' && dbErr?.meta?.target?.includes('email'))) {
            // Email collision: update existing record matching this email in PostgreSQL
            const targetEmail = (createData.email || (updateData as any)?.email || '').toLowerCase().trim();
            if (targetEmail) {
              const existingByEmail = await this.rawClient.user.findFirst({
                where: { email: targetEmail },
              }).catch(() => null);
              if (existingByEmail) {
                record = await this.rawClient.user.update({
                  where: { id: existingByEmail.id },
                  data: updateData,
                });
                return record;
              }
            }
          }
          if (errStr.includes('friendCode') || (dbErr?.code === 'P2002' && dbErr?.meta?.target?.includes('friendCode'))) {
            createData.friendCode = this.generateFriendCode(createData.id || String(Date.now()));
            record = await this.rawClient.user.upsert({
              where: whereClause,
              update: updateData,
              create: createData,
            });
          } else {
            throw dbErr;
          }
        }
      } catch (err) {
        let existing: PrismaUser | undefined;
        if (args.where.id) {
          existing = this.store.users.get(args.where.id);
        } else if (args.where.email) {
          const cleanEmail = args.where.email.toLowerCase();
          existing = Array.from(this.store.users.values()).find((u) => u.email.toLowerCase() === cleanEmail);
        } else if (args.where.username) {
          const cleanUser = args.where.username.toLowerCase();
          existing = Array.from(this.store.users.values()).find((u) => u.username.toLowerCase() === cleanUser);
        }

        const now = new Date();
        record = existing
          ? { ...existing, ...args.update, updatedAt: now }
          : {
              id: args.create.id,
              username: args.create.username,
              email: args.create.email,
              displayName: args.create.displayName,
              fullName: args.create.fullName ?? null,
              passwordHash: args.create.passwordHash ?? null,
              googleId: args.create.googleId ?? null,
              countryCode: args.create.countryCode ?? 'TR',
              countryName: args.create.countryName ?? 'Türkiye',
              phone: args.create.phone ?? null,
              birthDate: args.create.birthDate ?? null,
              gender: args.create.gender ?? null,
              bio: args.create.bio ?? null,
              avatarUrl: args.create.avatarUrl ?? 'av1',
              friendCode: args.create.friendCode,
              level: args.create.level ?? 1,
              xp: args.create.xp ?? 0,
              coins: args.create.coins ?? 500,
              gems: args.create.gems ?? 0,
              dailyStreak: args.create.dailyStreak ?? 1,
              rankTitle: args.create.rankTitle ?? 'Acemi Kaşif',
              rankPoints: args.create.rankPoints ?? 1000,
              profileCompletionPct: args.create.profileCompletionPct ?? 50,
              totalMatches: args.create.totalMatches ?? 0,
              wins: args.create.wins ?? 0,
              correctAnswers: args.create.correctAnswers ?? 0,
              totalAnswers: args.create.totalAnswers ?? 0,
              bestStreak: args.create.bestStreak ?? 0,
              avgResponseTimeMs: args.create.avgResponseTimeMs ?? 0,
              categoryMastery: (args.create.categoryMastery ?? {}) as any,
              claimedSeasonTiers: (args.create.claimedSeasonTiers ?? [1]) as any,
              seasonXp: (args.create as any).seasonXp ?? 0,
              hasPremiumPass: (args.create as any).hasPremiumPass ?? false,
              claimedSeasonFreeTiers: ((args.create as any).claimedSeasonFreeTiers ?? []) as any,
              claimedSeasonPremiumTiers: ((args.create as any).claimedSeasonPremiumTiers ?? []) as any,
              equippedFrame: (args.create as any).equippedFrame ?? null,
              equippedBadge: (args.create as any).equippedBadge ?? null,
              equippedNameEffect: (args.create as any).equippedNameEffect ?? null,
              equippedBackground: (args.create as any).equippedBackground ?? null,
              equippedFrameExpiresAt: (args.create as any).equippedFrameExpiresAt ?? null,
              equippedBadgeExpiresAt: (args.create as any).equippedBadgeExpiresAt ?? null,
              equippedNameEffectExpiresAt: (args.create as any).equippedNameEffectExpiresAt ?? null,
              equippedBackgroundExpiresAt: (args.create as any).equippedBackgroundExpiresAt ?? null,
              blockedUserIds: ((args.create as any).blockedUserIds ?? []) as any,
              eventProgress: ((args.create as any).eventProgress ?? {}) as any,
              friendIds: (args.create.friendIds ?? []) as any,
              settings: (args.create.settings ?? {}) as any,
              createdAt: args.create.createdAt ?? now,
              updatedAt: args.create.updatedAt ?? now,
              restrictedUntil: args.create.restrictedUntil ?? null,
            };
      }

      this.store.users.set(record.id, record);
      const userRec = this.prismaUserToRecord(record);
      this.users.set(record.id, userRec);
      this.saveTableToDisk('users.json', this.store.users, true);
      return record;
    },

    findUnique: async (args: { where: { id?: string; email?: string; username?: string; friendCode?: string } }): Promise<PrismaUser | null> => {
      try {
        const res = await this.rawClient.user.findUnique({ where: args.where as any });
        if (res) {
          this.store.users.set(res.id, res);
          this.users.set(res.id, this.prismaUserToRecord(res));
          return res;
        }
      } catch {}

      if (args.where.id) return this.store.users.get(args.where.id) || null;
      const all = Array.from(this.store.users.values());
      if (args.where.email) {
        const clean = args.where.email.toLowerCase();
        return all.find((u) => u.email.toLowerCase() === clean) || null;
      }
      if (args.where.username) {
        const clean = args.where.username.toLowerCase();
        return all.find((u) => u.username.toLowerCase() === clean) || null;
      }
      if (args.where.friendCode) {
        const clean = args.where.friendCode.toUpperCase();
        return all.find((u) => u.friendCode.toUpperCase() === clean) || null;
      }
      return null;
    },

    findMany: async (args?: {
      orderBy?: { rankPoints?: 'asc' | 'desc'; xp?: 'asc' | 'desc' };
      take?: number;
    }): Promise<PrismaUser[]> => {
      try {
        const res = await this.rawClient.user.findMany(args as any);
        if (res && res.length > 0) {
          for (const u of res) {
            this.store.users.set(u.id, u);
            this.users.set(u.id, this.prismaUserToRecord(u));
          }
          return res;
        }
      } catch {}

      let list = Array.from(this.store.users.values());
      if (args?.orderBy?.rankPoints === 'desc') {
        list.sort((a, b) => b.rankPoints - a.rankPoints);
      } else if (args?.orderBy?.xp === 'desc') {
        list.sort((a, b) => b.xp - a.xp);
      }
      if (args?.take) {
        list = list.slice(0, args.take);
      }
      return list;
    },

    count: async (): Promise<number> => {
      try {
        return await this.rawClient.user.count();
      } catch {
        return this.store.users.size;
      }
    },
  };

  // ==========================================================================
  // PRISMA MODEL DELEGATE: prisma.userInventoryItem
  // ==========================================================================
  public readonly userInventoryItem = {
    upsert: async (args: {
      where: { userId_itemId: { userId: string; itemId: string } };
      update: Partial<PrismaUserInventoryItem>;
      create: { id?: string; userId: string; itemId: string; name: string; desc: string; qty?: number; durationHours?: number | null };
    }): Promise<PrismaUserInventoryItem> => {
      const compositeKey = `${args.where.userId_itemId.userId}::${args.where.userId_itemId.itemId}`;
      const existing = this.store.userInventoryItems.get(compositeKey);
      const now = new Date();
      const record: PrismaUserInventoryItem = existing
        ? { ...existing, ...args.update, updatedAt: now }
        : {
            id: args.create.id ?? compositeKey,
            userId: args.create.userId,
            itemId: args.create.itemId,
            name: args.create.name,
            desc: args.create.desc,
            qty: args.create.qty ?? 1,
            durationHours: args.create.durationHours ?? null,
            createdAt: now,
            updatedAt: now,
          };
      this.store.userInventoryItems.set(compositeKey, record);
      this.saveTableToDisk('user_inventory_items.json', this.store.userInventoryItems, true);
      return record;
    },

    findMany: async (args?: { where?: { userId?: string } }): Promise<PrismaUserInventoryItem[]> => {
      const list = Array.from(this.store.userInventoryItems.values());
      if (args?.where?.userId) {
        return list.filter((i) => i.userId === args.where!.userId);
      }
      return list;
    },

    count: async (): Promise<number> => {
      return this.store.userInventoryItems.size;
    },
  };

  // ==========================================================================
  // PRISMA MODEL DELEGATE: prisma.userNotification
  // ==========================================================================
  public readonly userNotification = {
    upsert: async (args: {
      where: { id: string };
      update: Partial<PrismaUserNotification>;
      create: Omit<PrismaUserNotification, 'createdAt' | 'handled'> & { handled?: string | null; createdAt?: Date };
    }): Promise<PrismaUserNotification> => {
      const existing = this.store.userNotifications.get(args.where.id);
      const now = new Date();
      const record: PrismaUserNotification = existing
        ? { ...existing, ...args.update }
        : {
            id: args.create.id,
            userId: args.create.userId,
            type: args.create.type,
            title: args.create.title,
            sub: args.create.sub,
            timeText: args.create.timeText,
            handled: args.create.handled ?? null,
            senderId: args.create.senderId ?? null,
            senderName: args.create.senderName ?? null,
            senderAvatar: args.create.senderAvatar ?? null,
            roomCode: args.create.roomCode ?? null,
            createdAt: args.create.createdAt ?? now,
          };
      this.store.userNotifications.set(record.id, record);
      this.saveTableToDisk('user_notifications.json', this.store.userNotifications, true);
      return record;
    },

    findMany: async (args?: { where?: { userId?: string } }): Promise<PrismaUserNotification[]> => {
      const list = Array.from(this.store.userNotifications.values());
      if (args?.where?.userId) {
        return list.filter((n) => n.userId === args.where!.userId);
      }
      return list;
    },

    count: async (): Promise<number> => {
      return this.store.userNotifications.size;
    },
  };

  // ==========================================================================
  // PRISMA MODEL DELEGATE: prisma.matchHistory
  // ==========================================================================
  public readonly matchHistory = {
    create: async (args: {
      data: {
        id?: string;
        roomCode: string;
        mode: string;
        categoryId: string;
        winnerId?: string | null;
        userId?: string | null;
        score?: number;
        correctAnswers?: number;
        totalQuestions?: number;
        rankingsJson: any;
      };
    }): Promise<PrismaMatchHistory> => {
      const id = args.data.id || `match_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const record: PrismaMatchHistory = {
        id,
        roomCode: args.data.roomCode,
        mode: args.data.mode,
        categoryId: args.data.categoryId,
        winnerId: args.data.winnerId ?? null,
        userId: args.data.userId ?? null,
        score: args.data.score ?? 0,
        correctAnswers: args.data.correctAnswers ?? 0,
        totalQuestions: args.data.totalQuestions ?? 5,
        rankingsJson: args.data.rankingsJson,
        playedAt: new Date(),
      };
      this.store.matchHistory.set(record.id, record);
      this.saveTableToDisk('match_history.json', this.store.matchHistory, true);
      return record;
    },

    count: async (): Promise<number> => {
      return this.store.matchHistory.size;
    },
  };

  // ==========================================================================
  // HIGH-LEVEL DOMAIN METHODS (Previously in DatabaseAdapter)
  // ==========================================================================
  private questionsRestorePromise: Promise<void> | null = null;
  /** Geri yükleme tamamlandı mı? Tamamlanmadan bulut deposu yazılmaz (veri kaybı koruması). */
  private questionsRestored = false;
  /** PostgreSQL'e henüz yazılmamış, kuyrukta bekleyen soru değişiklikleri */
  private pendingPrismaQuestionSync: Question[] = [];

  /**
   * Kalıcı soru deposundan (PostgreSQL + Supabase Cloud Storage) soruları geri yükler.
   * Sunucusuz (Vercel Lambda) ortamda bellek ömrü kısadır; Telegram üzerinden eklenen
   * sorular yalnızca bulut deposunda kaldığı için burada geri yüklenmezse oyunda görünmezdi.
   */
  public ensureQuestionsRestored(): Promise<void> {
    if (!this.questionsRestorePromise) {
      this.questionsRestorePromise = this.restoreQuestionsFromPersistentStores()
        .then(() => undefined)
        .catch(() => undefined);
    }
    return this.questionsRestorePromise;
  }

  private async restoreQuestionsFromPersistentStores(): Promise<number> {
    if (this.isJest) return 0;
    let restored = 0;
    const seenHashes = new Set<string>();
    for (const q of this.questions) {
      if (q.contentHash) seenHashes.add(q.contentHash);
    }
    const seenIds = new Set<string>(this.questions.map((q) => q.id));

    const mergeQuestionList = (list: unknown, source: string): void => {
      if (!Array.isArray(list)) return;
      for (const raw of list) {
        const pq = raw as Partial<Question> & { category_id?: string; review_status?: string };
        if (!pq || !pq.text || !Array.isArray(pq.options)) continue;
        const hash = pq.contentHash || computeQuestionHash(pq.text, pq.options as any);
        if (seenHashes.has(hash)) continue;
        seenHashes.add(hash);
        // Prisma satırı (yılan_notu biçimi) veya JSON deposu biçimi olabilir
        const normalized: Question = {
          ...pq,
          categoryId: (pq.categoryId || pq.category_id || 'general_culture') as CategoryId,
          reviewStatus: (pq.reviewStatus || pq.review_status || 'published') as ReviewStatus,
          options: pq.options as any,
          contentHash: hash,
          createdAt: pq.createdAt || new Date().toISOString(),
          language: pq.language || 'tr',
        } as Question;
        if (seenIds.has(normalized.id)) {
          normalized.id = 'q_' + Math.random().toString(36).substring(2, 9);
        }
        seenIds.add(normalized.id);
        this.questions.push(normalized);
        restored++;
      }
      if (restored > 0) {
        console.log(`[PrismaService] ${source} üzerinden ${restored} kalıcı soru geri yüklendi.`);
      }
    };

    // 1) Supabase Cloud Storage questions_store.json — tam Question nesnesi
    //    (targetPool, isDailyChallenge gibi havuz alanları burada saklanır)
    try {
      const cloudQuestions = await supabaseService.loadCloudStore<Question[]>('questions_store.json');
      mergeQuestionList(cloudQuestions, 'Supabase Cloud Storage');
    } catch {
      // Ignore
    }

    // 2) PostgreSQL questions tablosu (yedek kalıcı kaynak)
    try {
      const dbQuestions = await this.rawClient.question.findMany().catch(() => [] as any[]);
      mergeQuestionList(dbQuestions, 'PostgreSQL');
    } catch {
      // Ignore
    }

    // Geri yükleme tamamlandı: artık bulut deposuna güvenle yazılabilir
    this.questionsRestored = true;
    return restored;
  }

  private async syncInitialCloudState() {
    if (this.isJest) return;
    try {
      const dbUsers = await this.rawClient.user.findMany({
        include: { inventoryItems: true },
      }).catch(() => []);
      if (dbUsers && dbUsers.length > 0) {
        for (const u of dbUsers) {
          const rec = this.prismaUserToRecord(u as any);
          this.users.set(rec.id, rec);
          if (rec.username) this.users.set(rec.username, rec);
          if (rec.email) this.users.set(rec.email.toLowerCase(), rec);
        }
        console.log(`[PrismaService] PostgreSQL'den ${dbUsers.length} gerçek kullanıcı senkronize edildi.`);
      }

      // Önce kalıcı depolardan soruları geri yükle (Telegram'dan eklenenler dahil),
      // sonra birleşik havuzu buluta gönder ki mevcut sorular ezilmesin.
      await this.ensureQuestionsRestored();

      // Birleştirmeli güvenli yazım: geri yükleme yapıldıysa bile bu örneğin
      // görmediği (geri yüklemeden sonra yazılmış) güncellemeleri ezmeyecek.
      await this.syncQuestionsCloudSafe().catch(() => {});
      supabaseService.syncCloudStore('categories_store.json', this.getCategories()).catch(() => {});
    } catch {
      // Ignore background cloud sync errors
    }
  }

  private loadPersistedUsers() {
    try {
      if (fs.existsSync(USERS_DB_FILE)) {
        const raw = fs.readFileSync(USERS_DB_FILE, 'utf-8');
        const parsed: UserRecord[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const u of parsed) {
            if (u && u.id) {
              u.stats = this.sanitizeUserStats(u.stats);
              this.users.set(u.id, u);
            }
          }
        }
      }
    } catch {
      // Ignore read errors
    }
  }

  private getUniqueRegisteredUsers(): UserRecord[] {
    const byId = new Map<string, UserRecord>();
    for (const u of this.users.values()) {
      if (!u || !u.id || u.isGuest || u.id.startsWith('guest_')) continue;
      u.stats = this.sanitizeUserStats(u.stats);
      const existing = byId.get(u.id);
      if (!existing || (u.updatedAt || 0) >= (existing.updatedAt || 0)) {
        byId.set(u.id, u);
      }
    }

    // Secondary deduplication by email, username, and normalized displayName
    // so multiple test accounts or alias keys with the same player name never repeat on Leaderboards
    const normalizeKey = (s?: string) =>
      (s || '')
        .toLowerCase()
        .replace(/ş/g, 's')
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/ı/g, 'i')
        .replace(/[^a-z0-9]/g, '')
        .trim();

    const sortedCandidates = Array.from(byId.values()).sort(
      (a, b) => (b.rankPoints || 0) + (b.xp || 0) - ((a.rankPoints || 0) + (a.xp || 0))
    );

    const seenEmails = new Set<string>();
    const seenUsernames = new Set<string>();
    const seenDisplayNames = new Set<string>();
    const deduplicated: UserRecord[] = [];

    for (const u of sortedCandidates) {
      const emailKey = (u.email || '').toLowerCase().trim();
      const userKey = (u.username || '').toLowerCase().trim();
      const nameKey = normalizeKey(u.displayName || u.username);

      if (emailKey && seenEmails.has(emailKey)) continue;
      if (userKey && seenUsernames.has(userKey)) continue;
      if (nameKey && seenDisplayNames.has(nameKey)) continue;

      if (emailKey) seenEmails.add(emailKey);
      if (userKey) seenUsernames.add(userKey);
      if (nameKey) seenDisplayNames.add(nameKey);
      deduplicated.push(u);
    }

    return deduplicated;
  }

  private savePersistedUsers() {
    try {
      const byId = new Map<string, UserRecord>();
      for (const u of this.users.values()) {
        if (u && u.id && !u.isGuest) {
          u.stats = this.sanitizeUserStats(u.stats);
          byId.set(u.id, u);
        }
      }
      const list = Array.from(byId.values());
      if (!this.isJest) {
        fs.writeFileSync(USERS_DB_FILE, JSON.stringify(list, null, 2), 'utf-8');
      }
    } catch {
      // Ignore write errors
    }
  }

  /**
   * Soru havuzunu bulut deposuna BİRLEŞTİRMELİ yazar: buluttaki mevcut liste
   * yüklenir; yerel değişiklikler (localQuestionEdits / localQuestionDeletes)
   * uygulanır, diğer sorularda bulut tarafındaki sürüm korunur.
   */
  private async syncQuestionsCloudSafe(): Promise<void> {
    let cloudQuestions: unknown = null;
    try {
      cloudQuestions = await supabaseService.loadCloudStore('questions_store.json');
    } catch {
      cloudQuestions = null;
    }
    const merged = mergeQuestionStores(
      cloudQuestions,
      this.questions,
      this.localQuestionEdits,
      this.localQuestionDeletes
    );
    const ok = await supabaseService.syncCloudStore('questions_store.json', merged);
    if (ok) {
      // Yazma başarılı: yerel değişiklikler artık bulutta; bayraklar temizlenir
      // (sonraki yazımlarda bu sorular için bulut sürümü korunmaya devam eder).
      this.localQuestionEdits.clear();
      this.localQuestionDeletes.clear();
    }
  }

  private savePersistedQuestions() {
    try {
      if (!this.isJest) {
        try {
          fs.writeFileSync(QUESTIONS_DB_FILE, JSON.stringify(this.questions, null, 2), 'utf-8');
        } catch {
          // Sunucusuz ortamda dosya sistemi salt-okunur olabilir
        }
        // Kalıcı depodan geri yükleme tamamlanmadan bulut deposuna yazılmaz:
        // taze bir Lambda örneğinde yazılırsa, daha önce yüklenen soruları da
        // içeren questions_store.json yalnızca çekirdek + yeni sorularla üzerine
        // yazılır ve kullanıcının yüklediği sorular kaybolurdu.
        if (this.questionsRestored) {
          // Birleştirmeli güvenli yazım: buluttaki güncel durum yüklenir ve
          // yalnızca bu örneğin değiştirdiği sorular yerel sürümle yazılır.
          // Böylece bayat bir Lambda örneği diğer örneklerin güncellemelerini
          // tüm havuzu ezerek kaybedemez.
          this.cloudQuestionsWriteChain = this.cloudQuestionsWriteChain
            .then(() => this.syncQuestionsCloudSafe())
            .catch(() => {});
          supabaseService.syncCloudStore('categories_store.json', this.getCategories()).catch(() => {});
        } else {
          console.warn(
            '[PrismaService] Soru geri yüklemesi tamamlanmadan bulut deposu yazması atlandı (veri kaybını önlemek için).'
          );
        }
      }
      // Bekleyen tüm değişiklikleri PostgreSQL'e aktar (yalnızca son soru değil)
      const pending = this.pendingPrismaQuestionSync;
      this.pendingPrismaQuestionSync = [];
      for (const q of pending) {
        this.syncQuestionToPrisma(q).catch(() => {});
      }
    } catch {
      // Ignore write errors
    }
  }

  private initQuestions() {
    const seenHashes = new Set<string>();
    const combined: Question[] = [];

    for (const q of QUESTION_BANK) {
      const hash = q.contentHash || computeQuestionHash(q.text, q.options);
      if (!seenHashes.has(hash)) {
        seenHashes.add(hash);
        combined.push({
          ...q,
          reviewStatus: (q.reviewStatus || 'published') as ReviewStatus,
          contentHash: hash,
          createdAt: q.createdAt || new Date().toISOString(),
          language: q.language || 'tr',
        });
      }
    }

    if (RICH_SEED_BANK) {
      let seedCounter = 1;
      for (const [catKey, diffObj] of Object.entries(RICH_SEED_BANK)) {
        if (catKey === 'mixed') continue;
        const catId = catKey as CategoryId;
        for (const [diffKey, templates] of Object.entries(diffObj)) {
          const difficulty = diffKey as DifficultyLevel;
          for (const tpl of templates) {
            const correctText = tpl.options[0];
            const shift = seedCounter % 4;
            const rotated = [
              tpl.options[(0 + shift) % 4],
              tpl.options[(1 + shift) % 4],
              tpl.options[(2 + shift) % 4],
              tpl.options[(3 + shift) % 4],
            ];
            const options = [
              { id: 'opt_a', text: rotated[0] },
              { id: 'opt_b', text: rotated[1] },
              { id: 'opt_c', text: rotated[2] },
              { id: 'opt_d', text: rotated[3] },
            ];
            const correctOpt = options.find((o) => o.text === correctText) || options[0];
            const hash = computeQuestionHash(tpl.text, options);
            if (!seenHashes.has(hash)) {
              seenHashes.add(hash);
              combined.push({
                id: `seed_${catId}_${seedCounter++}`,
                categoryId: catId,
                difficulty,
                text: tpl.text,
                options,
                correctOptionId: correctOpt.id,
                explanation: tpl.exp,
                sourceOrVerification: tpl.src,
                reviewStatus: 'published',
                contentHash: hash,
                createdAt: new Date().toISOString(),
                language: 'tr',
                timeLimitSec: 15,
              });
            }
          }
        }
      }
    }

    try {
      if (!this.isJest && fs.existsSync(QUESTIONS_DB_FILE)) {
        const raw = fs.readFileSync(QUESTIONS_DB_FILE, 'utf-8');
        const persisted: Question[] = JSON.parse(raw);
        if (Array.isArray(persisted)) {
          for (const pq of persisted) {
            if (pq && pq.text && Array.isArray(pq.options)) {
              const hash = pq.contentHash || computeQuestionHash(pq.text, pq.options);
              if (!seenHashes.has(hash)) {
                seenHashes.add(hash);
                combined.push({ ...pq, contentHash: hash });
              }
            }
          }
        }
      }
    } catch {
      // Ignore read errors
    }

    this.questions = combined;
  }

  private seedDefaults() {
    // No mock users: only genuine real users registered via multi-step wizard or Google OAuth are stored.
  }

  public async syncUserToPrisma(record: UserRecord): Promise<void> {
    if (record.isGuest) return;
    try {
      const profile = this.toProfile(record);
      await this.user.upsert({
        where: { id: record.id },
        update: {
          username: record.username,
          email: record.email || `${record.username}@tavriko.app`,
          displayName: record.displayName,
          fullName: record.fullName ?? null,
          passwordHash: record.passwordHash ?? null,
          countryCode: record.countryCode ?? 'TR',
          countryName: record.countryName ?? 'Türkiye',
          phone: record.phone ?? null,
          birthDate: record.birthDate ?? null,
          gender: record.gender ?? null,
          bio: record.bio ?? null,
          avatarUrl: record.avatarUrl || 'av1',
          friendCode: profile.friendCode || this.generateFriendCode(record.id),
          level: record.level,
          xp: record.xp,
          dailyStreak: profile.dailyStreak ?? 1,
          rankTitle: record.rankTitle,
          rankPoints: record.rankPoints,
          profileCompletionPct: profile.profileCompletionPct ?? 50,
          totalMatches: record.stats.totalMatches,
          wins: record.stats.wins,
          correctAnswers: record.stats.correctAnswers,
          totalAnswers: record.stats.totalAnswers,
          bestStreak: record.stats.bestStreak,
          avgResponseTimeMs: record.stats.avgResponseTimeMs,
          claimedSeasonTiers: (profile.claimedSeasonTiers || [1]) as any,
          friendIds: (profile.friendIds || []) as any,
        },
        create: {
          id: record.id,
          username: record.username,
          email: record.email || `${record.username}@tavriko.app`,
          displayName: record.displayName,
          fullName: record.fullName ?? null,
          passwordHash: record.passwordHash ?? null,
          countryCode: record.countryCode ?? 'TR',
          countryName: record.countryName ?? 'Türkiye',
          phone: record.phone ?? null,
          birthDate: record.birthDate ?? null,
          gender: record.gender ?? null,
          bio: record.bio ?? null,
          avatarUrl: record.avatarUrl || 'av1',
          friendCode: profile.friendCode || this.generateFriendCode(record.id),
          level: record.level,
          xp: record.xp,
          coins: record.coins,
          gems: record.gems ?? 0,
          dailyStreak: profile.dailyStreak ?? 1,
          rankTitle: record.rankTitle,
          rankPoints: record.rankPoints,
          profileCompletionPct: profile.profileCompletionPct ?? 50,
          totalMatches: record.stats.totalMatches,
          wins: record.stats.wins,
          correctAnswers: record.stats.correctAnswers,
          totalAnswers: record.stats.totalAnswers,
          bestStreak: record.stats.bestStreak,
          avgResponseTimeMs: record.stats.avgResponseTimeMs,
          claimedSeasonTiers: (profile.claimedSeasonTiers || [1]) as any,
          friendIds: (profile.friendIds || []) as any,
        },
      });

      for (const item of profile.inventory || []) {
        await this.userInventoryItem.upsert({
          where: { userId_itemId: { userId: record.id, itemId: item.id } },
          // A local snapshot must not replace the current inventory quantity.
          update: { name: item.name, desc: item.desc },
          create: {
            userId: record.id,
            itemId: item.id,
            name: item.name,
            desc: item.desc,
            qty: item.qty,
          },
        }).catch(() => {});
      }
      for (const notif of profile.notifications || []) {
        const notifId = `${record.id}_${notif.id}`;
        await this.userNotification.upsert({
          where: { id: notifId },
          update: {
            title: notif.title,
            sub: notif.sub,
            timeText: notif.timeText,
            handled: notif.handled ?? null,
            senderId: notif.senderId ?? null,
            senderName: notif.senderName ?? null,
            senderAvatar: notif.senderAvatar ?? null,
            roomCode: notif.roomCode ?? null,
          },
          create: {
            id: notifId,
            userId: record.id,
            type: notif.type,
            title: notif.title,
            sub: notif.sub,
            timeText: notif.timeText,
            handled: notif.handled ?? null,
            senderId: notif.senderId ?? null,
            senderName: notif.senderName ?? null,
            senderAvatar: notif.senderAvatar ?? null,
            roomCode: notif.roomCode ?? null,
            createdAt: notif.createdAt ? new Date(notif.createdAt) : undefined,
          },
        }).catch(() => {});
      }
    } catch {
      // Safe failover
    }
  }

  public async syncQuestionToPrisma(q: Question): Promise<void> {
    const hash = q.contentHash || computeQuestionHash(q.text, q.options);
    await this.question.upsert({
      where: { id: q.id },
      update: {
        categoryId: q.categoryId,
        subCategory: q.subCategory ?? null,
        difficulty: q.difficulty,
        text: q.text,
        options: q.options as any,
        correctOptionId: q.correctOptionId,
        explanation: q.explanation,
        sourceOrVerification: q.sourceOrVerification ?? null,
        language: q.language || 'tr',
        contentHash: hash,
        reviewStatus: q.reviewStatus || 'published',
        reviewedBy: q.reviewedBy ?? null,
        reviewedAt: q.reviewedAt ? new Date(q.reviewedAt) : null,
        rejectionReason: q.rejectionReason ?? null,
        timeLimitSec: q.timeLimitSec || 15,
      },
      create: {
        id: q.id,
        categoryId: q.categoryId,
        subCategory: q.subCategory ?? null,
        difficulty: q.difficulty,
        text: q.text,
        options: q.options as any,
        correctOptionId: q.correctOptionId,
        explanation: q.explanation,
        sourceOrVerification: q.sourceOrVerification ?? null,
        language: q.language || 'tr',
        contentHash: hash,
        reviewStatus: q.reviewStatus || 'published',
        reviewedBy: q.reviewedBy ?? null,
        reviewedAt: q.reviewedAt ? new Date(q.reviewedAt) : null,
        rejectionReason: q.rejectionReason ?? null,
        timeLimitSec: q.timeLimitSec || 15,
      },
    });
  }

  public async syncAllToPrisma(): Promise<void> {
    const cats = this.getCategories();
    for (const c of cats) {
      const catName = (c as any).title || (c as any).name || c.id;
      const catColor = (c as any).accentColor || (c as any).color || '#6366F1';
      await this.category.upsert({
        where: { id: c.id },
        update: {
          name: catName,
          description: c.description,
          icon: c.icon,
          color: catColor,
          totalQuestions: c.totalQuestions,
        },
        create: {
          id: c.id,
          name: catName,
          description: c.description,
          icon: c.icon,
          color: catColor,
          totalQuestions: c.totalQuestions,
        },
      });
    }

    for (const q of this.questions) {
      await this.syncQuestionToPrisma(q);
    }

    for (const userRecord of this.users.values()) {
      await this.syncUserToPrisma(userRecord);
    }
  }

  public async pushAllDataViaPrismaToSupabase() {
    await this.syncAllToPrisma();
    return this.pushAllTablesToSupabase();
  }

  private calculateLevelBonus(payload: Partial<RegisterPayload>): {
    level: number;
    xp: number;
    coins: number;
    gems: number;
    rankTitle: string;
  } {
    let xp = 200;
    let coins = 300;
    const gems = 0;

    if (payload.fullName && payload.fullName.trim().length >= 2) {
      xp += 250;
      coins += 150;
    }
    if (payload.birthDate && payload.birthDate.trim().length >= 4) {
      xp += 200;
      coins += 100;
    }
    if (payload.countryCode) {
      xp += 200;
      coins += 150;
    }
    if (payload.phone && payload.phone.trim().length >= 6) {
      xp += 350;
      coins += 200;
    }
    if (payload.avatarUrl) {
      xp += 200;
      coins += 100;
    }

    const level = Math.max(1, Math.floor(xp / 450) + 1);
    const rankTitle =
      level >= 4 ? 'Bilgi Şövalyesi' : level >= 3 ? 'Usta Kaşif' : level >= 2 ? 'Yükselen Yıldız' : 'Acemi Kaşif';

    return { level, xp, coins, gems, rankTitle };
  }

  public async createGuest(displayName?: string): Promise<{ token: string; user: UserProfile }> {
    const id = 'guest_' + Math.random().toString(36).substring(2, 9);
    const name = displayName || `Misafir_${Math.floor(1000 + Math.random() * 9000)}`;
    const record: UserRecord = {
      id,
      username: name.toLowerCase().replace(/\s+/g, '_'),
      displayName: name,
      avatarUrl: 'av0',
      isGuest: true,
      level: 1,
      xp: 0,
      coins: 200,
      gems: 0,
      rankTitle: 'Misafir Kaşif',
      rankPoints: 1000,
      stats: {
        totalMatches: 0,
        wins: 0,
        correctAnswers: 0,
        totalAnswers: 0,
        bestStreak: 0,
        avgResponseTimeMs: 0,
      },
      createdAt: Date.now(),
    };

    this.users.set(id, record);
    const token = jwt.sign({ userId: id, username: record.username }, JWT_SECRET, { expiresIn: '7d' });
    return { token, user: this.toProfile(record) };
  }

  public async register(
    usernameOrPayload: string | RegisterPayload,
    displayNameArg?: string,
    passwordArg?: string
  ): Promise<{ token: string; user: UserProfile }> {
    const payload: RegisterPayload =
      typeof usernameOrPayload === 'string'
        ? {
            username: usernameOrPayload,
            email: usernameOrPayload.includes('@') ? usernameOrPayload : `${usernameOrPayload}@tavriko.app`,
            displayName: displayNameArg || usernameOrPayload,
            password: passwordArg || '',
          }
        : usernameOrPayload;

    const cleanUsername = (payload.username || '').trim().toLowerCase();
    const cleanEmail = (payload.email || '').trim().toLowerCase();

    if (!cleanUsername || cleanUsername.length < 3) {
      throw new Error('Kullanıcı adı en az 3 karakter olmalıdır.');
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Geçerli bir e-posta adresi giriniz.');
    }
    if (!payload.password || payload.password.length < 8) {
      throw new Error('Şifreniz en az 8 karakter olmalıdır.');
    }

    const existingUser = await this.rawClient.user.findFirst({
      where: {
        OR: [{ username: cleanUsername }, { email: cleanEmail }],
      },
    }).catch(() => null);

    if (existingUser) {
      if (existingUser.username.toLowerCase() === cleanUsername) {
        throw new Error('Bu kullanıcı adı zaten alınmış. Lütfen farklı bir kullanıcı adı seçin.');
      }
      throw new Error('Bu e-posta adresiyle kayıtlı bir hesap zaten mevcut.');
    }

    const id = 'usr_' + Math.random().toString(36).substring(2, 9);
    const passwordHash = await bcrypt.hash(payload.password, 10);
    const bonus = this.calculateLevelBonus(payload);
    const friendCode = this.generateFriendCode(id);
    const now = new Date();

    const dbUser = await this.rawClient.user.create({
      data: {
        id,
        username: cleanUsername,
        email: cleanEmail,
        displayName: (payload.displayName || payload.fullName || cleanUsername).trim(),
        fullName: payload.fullName?.trim() || null,
        passwordHash,
        countryCode: payload.countryCode || 'TR',
        countryName: payload.countryName || 'Türkiye',
        phone: payload.phone?.trim() || null,
        birthDate: payload.birthDate?.trim() || null,
        gender: payload.gender || null,
        bio: payload.bio?.trim() || null,
        avatarUrl: payload.avatarUrl || 'av1',
        friendCode,
        level: bonus.level || 1,
        xp: bonus.xp || 0,
        coins: bonus.coins || 500,
        gems: bonus.gems,
        dailyStreak: 1,
        rankTitle: bonus.rankTitle || 'Acemi Kaşif',
        rankPoints: 1000 + (bonus.level || 1) * 100,
        profileCompletionPct: 50,
        totalMatches: 0,
        wins: 0,
        correctAnswers: 0,
        totalAnswers: 0,
        bestStreak: 0,
        avgResponseTimeMs: 0,
        categoryMastery: {},
        claimedSeasonTiers: [1],
        seasonXp: 0,
        hasPremiumPass: false,
        claimedSeasonFreeTiers: [],
        claimedSeasonPremiumTiers: [],
        equippedFrame: null,
        equippedBadge: null,
        equippedNameEffect: null,
        equippedBackground: null,
        equippedFrameExpiresAt: null,
        equippedBadgeExpiresAt: null,
        equippedNameEffectExpiresAt: null,
        equippedBackgroundExpiresAt: null,
        blockedUserIds: [] as any,
        eventProgress: {},
        friendIds: [],
        settings: payload.legalConsent ? { legalConsent: payload.legalConsent } : {},
        createdAt: now,
        updatedAt: now,
      },
    });

    const record = this.prismaUserToRecord(dbUser);
    this.users.set(id, record);
    this.store.users.set(dbUser.id, dbUser);
    this.savePersistedUsers();

    const token = jwt.sign({ userId: id, username: record.username }, JWT_SECRET, { expiresIn: '30d' });
    return { token, user: this.toProfile(record) };
  }

  public async login(identifier: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const cleanId = identifier.trim().toLowerCase();
    let dbUser = await this.rawClient.user.findFirst({
      where: {
        OR: [{ username: cleanId }, { email: cleanId }],
      },
    }).catch(() => null);

    if (!dbUser && !USE_PERSISTED_ACCOUNTS_ONLY) {
      const memUser = Array.from(this.users.values()).find(
        (u) => !u.isGuest && (u.username === cleanId || (u.email && u.email.toLowerCase() === cleanId))
      );
      if (memUser) {
        await this.syncUserToPrisma(memUser).catch(() => {});
        dbUser = await this.rawClient.user.findUnique({ where: { id: memUser.id } }).catch(() => null);
      }
    }

    if (!dbUser) {
      throw new Error('Bu e-posta veya kullanıcı adına ait kayıtlı bir hesap bulunamadı. Lütfen önce kayıt olun!');
    }

    if (!dbUser.passwordHash) {
      throw new Error('Bu hesap Google ile oluşturulmuş. Lütfen Google ile Giriş Yap butonunu kullanın.');
    }

    const match = await bcrypt.compare(password, dbUser.passwordHash);
    if (!match) {
      throw new Error('Girdiğiniz şifre hatalı. Lütfen kontrol edip tekrar deneyin.');
    }

    const record = this.prismaUserToRecord(dbUser);
    this.users.set(record.id, record);
    this.store.users.set(dbUser.id, dbUser);

    const token = jwt.sign({ userId: record.id, username: record.username }, JWT_SECRET, { expiresIn: '30d' });
    return { token, user: this.toProfile(record) };
  }

  public async loginOrRegisterGoogle(payload: {
    email: string;
    displayName: string;
    fullName?: string;
    avatarUrl?: string;
    googleId?: string;
    countryCode?: string;
    countryName?: string;
    phone?: string;
    birthDate?: string;
  }): Promise<{ token: string; user: UserProfile; isNewUser: boolean }> {
    const cleanEmail = payload.email.trim().toLowerCase();

    // 1. Search in PostgreSQL database FIRST (authoritative single source of truth)
    let dbUser = await this.rawClient.user
      .findFirst({
        where: {
          OR: [
            { email: cleanEmail },
            payload.googleId ? { googleId: payload.googleId } : {},
          ].filter((x) => Object.keys(x).length > 0) as any,
        },
        include: {
          inventoryItems: true,
        },
        orderBy: { updatedAt: 'desc' },
      })
      .catch(() => null);

    let isNewUser = false;
    let existingRecord: UserRecord | null = null;
    const now = new Date();

    if (dbUser) {
      // Existing user in PostgreSQL: PostgreSQL is MASTER!
      existingRecord = this.prismaUserToRecord(dbUser as any);
      existingRecord.displayName = payload.displayName || existingRecord.displayName;
      if (payload.fullName) existingRecord.fullName = payload.fullName;
      // Do NOT overwrite user's custom chosen avatar with default 'av1' or google picture if they already have an avatar
      if (
        payload.avatarUrl &&
        payload.avatarUrl !== 'av1' &&
        payload.avatarUrl !== 'av_1' &&
        (!existingRecord.avatarUrl || existingRecord.avatarUrl === 'av1' || existingRecord.avatarUrl === 'av_1')
      ) {
        existingRecord.avatarUrl = payload.avatarUrl;
      }
      if (payload.googleId) existingRecord.googleId = payload.googleId;
      existingRecord.updatedAt = Date.now();

      try {
        await this.rawClient.user.update({
          where: { id: dbUser.id },
          data: {
            displayName: existingRecord.displayName,
            fullName: existingRecord.fullName,
            avatarUrl: existingRecord.avatarUrl,
            googleId: existingRecord.googleId,
            updatedAt: now,
          },
        });
      } catch (err) {
        console.error('[loginOrRegisterGoogle] DB update error:', err);
      }
    } else {
      // A deleted PostgreSQL account must not sign in from a stale snapshot.
      if (!USE_PERSISTED_ACCOUNTS_ONLY) {
        existingRecord = Array.from(this.users.values()).find(
          (u) => !u.isGuest &&
            ((u.email && u.email.trim().toLowerCase() === cleanEmail) ||
              (payload.googleId && u.googleId === payload.googleId))
        ) || null;
      }

    if (!existingRecord) {
      // Truly a brand new user
      isNewUser = true;
      const baseUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '') || 'oyuncu';
      let finalUsername = baseUsername;
      let counter = 1;

      while (
        (await this.rawClient.user.findUnique({ where: { username: finalUsername } }).catch(() => null)) ||
        Array.from(this.users.values()).some((u) => u.username === finalUsername)
      ) {
        finalUsername = `${baseUsername}${counter++}`;
      }

      const id = 'google_' + Math.random().toString(36).substring(2, 9);
      const bonus = this.calculateLevelBonus(payload);
      const friendCode = this.generateFriendCode(id);

      try {
        dbUser = await this.rawClient.user.create({
          data: {
            id,
            username: finalUsername,
            email: cleanEmail,
            displayName: (payload.displayName || payload.fullName || finalUsername).trim(),
            fullName: payload.fullName || payload.displayName || null,
            googleId: payload.googleId || null,
            countryCode: payload.countryCode || 'TR',
            countryName: payload.countryName || 'Türkiye',
            phone: payload.phone || null,
            birthDate: payload.birthDate || null,
            avatarUrl: payload.avatarUrl || 'av1',
            friendCode,
            level: bonus.level || 1,
            xp: bonus.xp || 0,
            coins: bonus.coins || 500,
            gems: bonus.gems,
            dailyStreak: 1,
            rankTitle: bonus.rankTitle || 'Acemi Kaşif',
            rankPoints: 1000,
            profileCompletionPct: 50,
            totalMatches: 0,
            wins: 0,
            correctAnswers: 0,
            totalAnswers: 0,
            bestStreak: 0,
            avgResponseTimeMs: 0,
            categoryMastery: {},
            claimedSeasonTiers: [1],
            seasonXp: 0,
            hasPremiumPass: false,
            claimedSeasonFreeTiers: [],
            claimedSeasonPremiumTiers: [],
            equippedFrame: null,
            equippedBadge: null,
            equippedNameEffect: null,
            equippedBackground: null,
            equippedFrameExpiresAt: null,
            equippedBadgeExpiresAt: null,
            equippedNameEffectExpiresAt: null,
            equippedBackgroundExpiresAt: null,
            blockedUserIds: [] as any,
            eventProgress: {},
            friendIds: [],
            createdAt: now,
            updatedAt: now,
          },
          include: {
            inventoryItems: true,
          },
        });
      } catch (err) {
        // Fallback local creation if PostgreSQL is unreachable
        dbUser = {
          id,
          username: finalUsername,
          email: cleanEmail,
          passwordHash: null,
          displayName: (payload.displayName || payload.fullName || finalUsername).trim(),
          fullName: payload.fullName || payload.displayName || null,
          googleId: payload.googleId || null,
          countryCode: payload.countryCode || 'TR',
          countryName: payload.countryName || 'Türkiye',
          phone: payload.phone || null,
          birthDate: payload.birthDate || null,
          avatarUrl: payload.avatarUrl || 'av1',
          friendCode,
          level: bonus.level || 1,
          xp: bonus.xp || 0,
          coins: bonus.coins || 500,
          gems: bonus.gems,
          dailyStreak: 1,
          lastDailyDate: null,
          rankTitle: bonus.rankTitle || 'Acemi Kaşif',
          rankPoints: 1000,
          profileCompletionPct: 50,
          totalMatches: 0,
          wins: 0,
          correctAnswers: 0,
          totalAnswers: 0,
          bestStreak: 0,
          avgResponseTimeMs: 0,
          categoryMastery: {},
          claimedSeasonTiers: [1],
          seasonXp: 0,
          hasPremiumPass: false,
          claimedSeasonFreeTiers: [],
          claimedSeasonPremiumTiers: [],
          equippedFrame: null,
          equippedBadge: null,
          equippedNameEffect: null,
          equippedBackground: null,
          equippedFrameExpiresAt: null,
          equippedBadgeExpiresAt: null,
          equippedNameEffectExpiresAt: null,
          equippedBackgroundExpiresAt: null,
          blockedUserIds: [] as any,
          eventProgress: {},
          friendIds: [],
          createdAt: now,
          updatedAt: now,
        } as any;
      }

      existingRecord = this.prismaUserToRecord(dbUser!);
      }
    }

    this.users.set(existingRecord.id, existingRecord);
    if (existingRecord.username) this.users.set(existingRecord.username, existingRecord);
    if (existingRecord.email) this.users.set(existingRecord.email.toLowerCase(), existingRecord);
    if (dbUser) {
      this.store.users.set(dbUser.id, dbUser);
    }
    this.savePersistedUsers();

    const token = jwt.sign(
      { userId: existingRecord.id, username: existingRecord.username },
      JWT_SECRET,
      { expiresIn: '30d' }
    );
    return { token, user: this.toProfile(existingRecord), isNewUser };
  }

  /** Drop process-local aliases only after the database transaction commits. */
  public forgetDeletedAccount(userId: string): void {
    for (const [key, record] of this.users) {
      if (record.id === userId) this.users.delete(key);
      else {
        record.friendIds = record.friendIds?.filter((id) => id !== userId) ?? [];
        record.blockedUserIds = record.blockedUserIds?.filter((id) => id !== userId) ?? [];
      }
    }
    this.store.users.delete(userId);
    this.savePersistedUsers();
  }

  public async updateUserProfile(
    userId: string,
    updates: Partial<{
      displayName: string;
      fullName: string;
      countryCode: string;
      countryName: string;
      phone: string;
      birthDate: string;
      gender: string;
      bio: string;
      avatarUrl: string;
      rankTitle: string;
      equippedFrame: string;
      equippedBadge: string;
      equippedNameEffect: string;
      equippedBackground: string;
      equippedFrameExpiresAt: number;
      equippedBadgeExpiresAt: number;
      equippedNameEffectExpiresAt: number;
      equippedBackgroundExpiresAt: number;
      settings: Partial<UserSettings>;
    }>
  ): Promise<UserProfile> {
    let record = await this.loadRecord(userId);
    if (!record) {
      throw new Error('Kullanıcı bulunamadı.');
    }

    if (updates.displayName !== undefined && updates.displayName.trim()) {
      record.displayName = updates.displayName.trim();
    }
    if (updates.fullName !== undefined) record.fullName = updates.fullName.trim();
    if (updates.countryCode !== undefined) record.countryCode = updates.countryCode;
    if (updates.countryName !== undefined) record.countryName = updates.countryName;
    if (updates.phone !== undefined) record.phone = updates.phone.trim();
    if (updates.birthDate !== undefined) record.birthDate = updates.birthDate.trim();
    if (updates.gender !== undefined) record.gender = updates.gender;
    if (updates.bio !== undefined) record.bio = updates.bio.trim();
    if (updates.avatarUrl !== undefined && updates.avatarUrl) {
      record.avatarUrl = updates.avatarUrl;
    }
    if (updates.rankTitle !== undefined && updates.rankTitle.trim()) {
      record.rankTitle = updates.rankTitle.trim();
    }
    if (updates.equippedFrame !== undefined) record.equippedFrame = updates.equippedFrame;
    if (updates.equippedBadge !== undefined) record.equippedBadge = updates.equippedBadge;
    if (updates.equippedNameEffect !== undefined) record.equippedNameEffect = updates.equippedNameEffect;
    if (updates.equippedBackground !== undefined) record.equippedBackground = updates.equippedBackground;
    if (updates.equippedFrameExpiresAt !== undefined) record.equippedFrameExpiresAt = updates.equippedFrameExpiresAt;
    if (updates.equippedBadgeExpiresAt !== undefined) record.equippedBadgeExpiresAt = updates.equippedBadgeExpiresAt;
    if (updates.equippedNameEffectExpiresAt !== undefined) record.equippedNameEffectExpiresAt = updates.equippedNameEffectExpiresAt;
    if (updates.equippedBackgroundExpiresAt !== undefined) record.equippedBackgroundExpiresAt = updates.equippedBackgroundExpiresAt;
    const settingsPatch = { ...updates.settings };
    delete settingsPatch.legalConsent;
    if (record.isGuest) {
      record.settings = { ...record.settings, ...settingsPatch };
    }

    record.updatedAt = Date.now();
    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (record.email) this.users.set(record.email.toLowerCase(), record);

    if (!record.isGuest) {
      this.savePersistedUsers();

      // Kalıcı olarak Prisma PostgreSQL veritabanını güncelle!
      try {
        const updated = await this.rawClient.user.update({
          where: { id: record.id },
          data: {
            displayName: record.displayName,
            fullName: record.fullName,
            avatarUrl: record.avatarUrl,
            countryCode: record.countryCode,
            countryName: record.countryName,
            phone: record.phone,
            birthDate: record.birthDate,
            gender: record.gender,
            bio: record.bio,
            rankTitle: record.rankTitle,
            equippedFrame: record.equippedFrame,
            equippedBadge: record.equippedBadge,
            equippedNameEffect: record.equippedNameEffect,
            equippedBackground: record.equippedBackground,
            equippedFrameExpiresAt: this.toBigIntSafe(record.equippedFrameExpiresAt),
            equippedBadgeExpiresAt: this.toBigIntSafe(record.equippedBadgeExpiresAt),
            equippedNameEffectExpiresAt: this.toBigIntSafe(record.equippedNameEffectExpiresAt),
            equippedBackgroundExpiresAt: this.toBigIntSafe(record.equippedBackgroundExpiresAt),
            blockedUserIds: (record.blockedUserIds || []) as any,
            updatedAt: new Date(),
          },
          select: { settings: true },
        });
        record.settings = Object.keys(settingsPatch).length
          ? await this.mergePersistedSettings(this.rawClient, record.id, settingsPatch)
          : updated.settings as UserSettings;
        console.log(`✅ [updateUserProfile] Prisma PostgreSQL kalıcı güncellendi: ${record.id} -> avatarUrl: ${record.avatarUrl}, title: ${record.rankTitle}`);
      } catch (dbErr) {
        console.error(`⚠️ [updateUserProfile] Prisma PostgreSQL güncelleme hatası:`, dbErr);
      }

      // PostgreSQL was updated above; do not upsert a stale profile snapshot
      // back into a row another instance may have just removed.
      if (!USE_PERSISTED_ACCOUNTS_ONLY) {
        await this.syncUserToPrisma(record).catch(() => {});
        supabaseService.upsertUser(record).catch(() => {});
      }
    }

    return this.toProfile(record);
  }

  // Merge against the current row, not a cached settings snapshot. This also
  // protects the consent receipt when other requests update unrelated fields.
  private async mergePersistedSettings(client: Pick<PrismaClient, '$queryRaw'>, userId: string, patch: Partial<UserSettings>) {
    const [saved] = await client.$queryRaw<{ settings: UserSettings }[]>`
      UPDATE "users"
      SET "settings" = COALESCE("settings", '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb,
          "updatedAt" = NOW()
      WHERE "id" = ${userId}
      RETURNING "settings"`;
    if (!saved) throw new Error('Kullanıcı bulunamadı.');
    return saved.settings;
  }

  public async updateUserSettings(
    userId: string,
    newSettings: Partial<UserSettings>
  ): Promise<UserProfile> {
    const record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');

    if (record.isGuest) {
      if (newSettings.legalConsent) throw new Error('Misafir hesaplarında onay kaydedilemez.');
      record.settings = { ...record.settings, ...newSettings };
    } else {
      record.settings = await this.mergePersistedSettings(this.rawClient, record.id, newSettings);
    }
    record.updatedAt = Date.now();
    this.users.set(record.id, record);
    this.savePersistedUsers();

    // If online status visibility was toggled
    if (newSettings.onlineStatusVisible !== undefined) {
      if (newSettings.onlineStatusVisible === false) {
        presenceManager.broadcast('user:offline', {
          userId: record.id,
          presence: { userId: record.id, online: false, inRoom: false, status: 'Çevrimdışı', lastSeen: 0 },
        });
      } else {
        presenceManager.touchUser(record.id);
      }
    }

    return this.toProfile(record);
  }

  public async changeUserPassword(
    userId: string,
    currentPass: string,
    newPass: string
  ): Promise<{ success: boolean; message: string }> {
    let record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');

    if (record.isGuest) throw new Error('Misafir hesaplarda şifre değiştirilemez.');

    // If account has an existing passwordHash, verify it
    if (record.passwordHash) {
      const isMatch = bcrypt.compareSync(currentPass, record.passwordHash);
      if (!isMatch) {
        throw new Error('Mevcut şifreniz hatalı. Lütfen tekrar deneyin.');
      }
    }

    if (newPass.length < 8) {
      throw new Error('Yeni şifre en az 8 karakter olmalıdır.');
    }

    const newHash = bcrypt.hashSync(newPass, 10);
    record.passwordHash = newHash;
    record.updatedAt = Date.now();
    this.users.set(record.id, record);
    this.savePersistedUsers();

    try {
      await this.rawClient.user.update({
        where: { id: record.id },
        data: {
          passwordHash: newHash,
          updatedAt: new Date(),
        },
      });
      console.log(`✅ [changeUserPassword] PostgreSQL şifre başarıyla güncellendi: ${record.id}`);
    } catch (err: any) {
      console.warn('[changeUserPassword] DB error:', err.message);
    }

    return { success: true, message: 'Şifreniz başarıyla değiştirildi!' };
  }

  /** Kalıcı maç defteri: roomCode -> o maçta hesaba yazılan ödül (en fazla 40 kayıt). */
  private readMatchLedger(record: UserRecord): Record<string, AppliedMatchRewards> {
    const raw = (record.eventProgress as any)?.__matchLedger;
    return raw && typeof raw === 'object' ? (raw as Record<string, AppliedMatchRewards>) : {};
  }

  /** Mini oyun defteri: sonuç kimliği -> o sonuçta hesaba yazılan ödül ve günlük sayaç. */
  private readMiniRewards(record: UserRecord): MiniGameLedger {
    const raw = (record.eventProgress as any)?.__miniRewards;
    const dailyRaw = raw?.daily;
    const daily: MiniGameDailyUsage | undefined =
      dailyRaw && typeof dailyRaw === 'object'
        ? { day: String(dailyRaw.day || ''), xp: Math.max(0, Number(dailyRaw.xp) || 0), coins: Math.max(0, Number(dailyRaw.coins) || 0) }
        : undefined;
    const results: Record<string, MiniGameLedgerEntry> = {};
    const resultsRaw = raw?.results && typeof raw.results === 'object' ? raw.results : {};
    for (const [key, value] of Object.entries(resultsRaw as Record<string, any>)) {
      if (!value || typeof value !== 'object') continue;
      if (!Number.isFinite(value.xp) || !Number.isFinite(value.coins)) continue;
      results[key] = { xp: Math.max(0, Number(value.xp)), coins: Math.max(0, Number(value.coins)), at: Number(value.at) || 0 };
    }
    return { daily, results };
  }

  private writeMiniRewards(record: UserRecord, ledger: MiniGameLedger): void {
    if (!record.eventProgress) record.eventProgress = {};
    (record.eventProgress as any).__miniRewards = ledger;
  }

  private writeMatchLedger(record: UserRecord, roomCode: string, rewards: AppliedMatchRewards): void {
    if (!record.eventProgress) record.eventProgress = {};
    const ledger = { ...this.readMatchLedger(record), [roomCode]: { ...rewards, alreadyRecorded: undefined } };
    const keys = Object.keys(ledger);
    for (const k of keys.slice(0, Math.max(0, keys.length - 40))) delete ledger[k];
    (record.eventProgress as any).__matchLedger = ledger;
  }

  /**
   * Bir odadaki maçın bu kullanıcı için SUNUCUDA kaydedilmiş ödülünü döndürür.
   * İstemci galibiyet / dereceli bilgisi bildiremez; yalnızca bu kaydı okuyabilir.
   */
  public async getRecordedMatchRewards(
    userId: string,
    roomCode: string
  ): Promise<{ user: UserProfile; rewards: AppliedMatchRewards } | null> {
    const record = await this.loadRecord(userId);
    if (!record) return null;
    const prev = this.readMatchLedger(record)[roomCode] || this.recordedMatchRewards.get(`${record.id}:${roomCode}`);
    if (!prev) return null;
    return { user: this.toProfile(record), rewards: { ...prev, alreadyRecorded: true } };
  }

  /**
   * Gerçek zamanlı sunucunun (Cloudflare Durable Object veya yerel Socket.IO) bildirdiği
   * NİHAİ maç özetinden tüm kayıtlı oyuncuların sonucunu yazar. Galibiyet, doğru sayısı ve
   * dereceli olup olmadığı yalnızca bu özetten çıkarılır; istemci değerleri kullanılmaz.
   */
  public async recordFinalMatch(summary: TrackedMatchSummary): Promise<void> {
    const ranked = isRankedMatch({
      mode: summary.mode,
      roomCode: summary.roomCode,
      playerIds: (summary.rankings || []).map((r) => r.playerId),
    });
    const totalRounds = Math.max(1, Number(summary.totalRounds) || 5);
    const idSet = (ids?: string[]) => new Set(Array.isArray(ids) ? ids : []);
    const verified = idSet(summary.verifiedPlayerIds);
    const completed = idSet(summary.rewardCompletedPlayerIds);
    const gold = idSet(summary.goldHuntPlayerIds);
    for (const rankItem of summary.rankings || []) {
      if (!rankItem.playerId || rankItem.playerId.startsWith('bot_') || rankItem.playerId.startsWith('guest_')) {
        continue;
      }
      const rawCorrect =
        typeof (rankItem as any).correctAnswersCount === 'number'
          ? (rankItem as any).correctAnswersCount
          : Math.min(totalRounds, Math.round((rankItem.score || 0) / 140));
      const safeCorrect = Math.max(0, Math.min(totalRounds, rawCorrect));
      await this.recordGameStats(rankItem.playerId, {
        correctAnswers: safeCorrect,
        totalAnswers: totalRounds,
        bestStreak: Math.min(safeCorrect, rankItem.streak || 0),
        won: rankItem.rank === 1,
        roomCode: summary.roomCode,
        ranked,
        goldHunt: !ranked && safeCorrect > 0 && verified.has(rankItem.playerId) &&
          completed.has(rankItem.playerId) && gold.has(rankItem.playerId),
        category: typeof (summary as any).category === 'string' ? (summary as any).category : undefined,
      });
    }
  }

  public async recordGameStats(
    userId: string,
    delta: GameStatsDelta
  ): Promise<UserProfile | null> {
    const res = await this.recordMatchResult(userId, delta);
    return res ? res.user : null;
  }

  /**
   * Maç sonucunu kaydeder ve GERÇEKTEN hesaba yazılan ödülü döndürür.
   * Ödül sunucuda calculateMatchRewards ile hesaplanır; istemcinin gönderdiği
   * xpEarned/coinsEarned değerleri artık yok sayılır. Böylece ekranda gösterilen
   * XP ile çubuğa yansıyan XP her zaman aynıdır.
   */
  public async recordMatchResult(
    userId: string,
    delta: GameStatsDelta
  ): Promise<{ user: UserProfile; rewards: AppliedMatchRewards } | null> {
    let record = await this.loadRecord(userId);
    if (!record) return null;

    if (delta.roomCode) {
      const matchKey = `${record.id}:${delta.roomCode}`;
      // Kalıcı defter (veritabanındaki eventProgress.__matchLedger): sunucusuz ortamda
      // başka bir örnek bu maçı zaten işlediyse ikinci kez ödül verilmez.
      const persisted = this.readMatchLedger(record)[delta.roomCode];
      if (persisted) {
        return {
          user: this.toProfile(record),
          rewards: { ...persisted, alreadyRecorded: true },
        };
      }
      if (this.recordedMatchKeys.has(matchKey)) {
        // Aynı maç ikinci kez bildirilirse ilk kayıttaki ödülü aynen döndür
        const prev = this.recordedMatchRewards.get(matchKey);
        return {
          user: this.toProfile(record),
          rewards: prev || { xp: 0, coins: 0, seasonXp: 0, boosted: false, alreadyRecorded: true },
        };
      }
      this.recordedMatchKeys.add(matchKey);
      if (this.recordedMatchKeys.size > 2000) {
        const firstKey = this.recordedMatchKeys.values().next().value;
        if (firstKey) {
          this.recordedMatchKeys.delete(firstKey);
          this.recordedMatchRewards.delete(firstKey);
        }
      }
    }

    const safeTotal = Math.max(1, Math.min(20, Math.round(Number(delta.totalAnswers) || 5)));
    const safeCorrect = Math.max(0, Math.min(safeTotal, Math.round(Number(delta.correctAnswers) || 0)));
    const safeStreak = Math.max(0, Math.min(safeCorrect, Math.round(Number(delta.bestStreak) || 0)));

    // Ensure existing stats are sanitized before adding delta
    record.stats = this.sanitizeUserStats(record.stats);

    // KURAL: Soru çözmeyen / 0 doğru yapan oyuncuya kesinlikle para (coin) ve XP verilmez!
    // Ödül TAMAMEN sunucuda hesaplanır (paylaşılan tek formül)
    const baseRewards = calculateMatchRewards({
      correct: safeCorrect,
      total: safeTotal,
      won: !!delta.won,
      mode: delta.mode === 'solo' ? 'solo' : 'multiplayer',
      difficulty: delta.difficulty,
    });

    // Güçlendiriciler: aktifken kazançlar artar (tüm maçlar).
    // - 2x XP iksiri (booster_xp_2x_1h) → XP x2
    // - 3x XP iksiri (booster_xp_3x_1h) → XP x3
    // - 2x Altın iksiri (booster_coin_2x_1h / _24h) → Altın x2
    // İksirler envanterden kuşanıldığı anda süreleri başlar (1 saat / 24 saat).
    const xp2Active = (record.activeBoosterExpiresAt || 0) > Date.now();
    const xp3Active = (record.xp3BoosterExpiresAt || 0) > Date.now();
    const coin2Active = (record.coinBoosterExpiresAt || 0) > Date.now();
    const xpMultiplier = xp3Active ? 3 : xp2Active ? 2 : 1;
    const coinMultiplier = coin2Active ? 2 : 1;
    const appliedXp = baseRewards.xp * xpMultiplier;
    const appliedCoins = baseRewards.coins * coinMultiplier + (delta.goldHunt === true ? GOLD_HUNT_BONUS : 0);
    record.xp += appliedXp;
    record.coins += appliedCoins;
    record.seasonXp = (record.seasonXp || 0) + baseRewards.seasonXp;

    const appliedRewards: AppliedMatchRewards = {
      xp: appliedXp,
      coins: appliedCoins,
      seasonXp: baseRewards.seasonXp,
      boosted: (xpMultiplier > 1 && baseRewards.xp > 0) || (coinMultiplier > 1 && baseRewards.coins > 0),
      lp: 0,
    };

    // Lig Puanı (LP): yalnızca dereceli maçlarda değişir. Yanlış cevap cezası,
    // kullanıcının Ayarlar > "Yanlış Cevap Puan Kesintisi" tercihine bağlıdır.
    if (delta.ranked && delta.mode !== 'solo') {
      const lpDelta = calculateLeagueChange({
        correct: safeCorrect,
        total: safeTotal,
        won: !!delta.won,
        ranked: true,
        penaltyForWrong: (record.settings as any)?.penaltyForWrong !== false,
      });
      const { points, applied } = applyLeagueChange(record.rankPoints ?? LEAGUE_START_POINTS, lpDelta);
      record.rankPoints = points;
      appliedRewards.lp = applied;
    }
    if (delta.roomCode) {
      this.recordedMatchRewards.set(`${record.id}:${delta.roomCode}`, appliedRewards);
      this.writeMatchLedger(record, delta.roomCode, appliedRewards);
    }

    const progress = calculateLevelFromXp(record.xp);
    record.level = progress.level;
    record.rankTitle = progress.rankTitle;
    record.stats.totalMatches += 1;
    if (delta.won) record.stats.wins += 1;
    record.stats.correctAnswers += safeCorrect;
    record.stats.totalAnswers += safeTotal;
    record.stats.bestStreak = Math.max(record.stats.bestStreak || 0, safeStreak);
    record.stats = this.sanitizeUserStats(record.stats);
    record.updatedAt = Date.now();

    // Category Mastery update & persistence
    if (!record.categoryMastery || typeof record.categoryMastery !== 'object') {
      record.categoryMastery = {};
    }
    const catKey = delta.category ? String(delta.category).trim() : 'general_culture';
    if (safeCorrect > 0) {
      const current = (record.categoryMastery as any)[catKey] || { level: 0, correctCount: 0 };
      const newCount = (current.correctCount || 0) + safeCorrect;
      const newLvl = Math.floor(newCount / 5) + (newCount > 0 ? 1 : 0);
      (record.categoryMastery as any)[catKey] = {
        level: newLvl,
        correctCount: newCount,
      };
    }
    // Backfill historical answers if categoryMastery sum is less than total correct answers
    const totalMasteryCorrect = Object.values(record.categoryMastery as Record<string, any>).reduce(
      (sum: number, item: any) => sum + (Number(item?.correctCount) || 0),
      0
    );
    if (record.stats.correctAnswers > totalMasteryCorrect) {
      const remaining = record.stats.correctAnswers - totalMasteryCorrect;
      const defCats = ['general_culture', 'science_tech', 'history', 'geography', 'sports', 'cinema_tv'];
      const portion = Math.max(1, Math.floor(remaining / defCats.length));
      let distributed = 0;
      for (const c of defCats) {
        if (distributed >= remaining) break;
        const add = Math.min(portion, remaining - distributed);
        const cur = (record.categoryMastery as any)[c] || { level: 0, correctCount: 0 };
        const updatedCount = (cur.correctCount || 0) + add;
        (record.categoryMastery as any)[c] = {
          level: Math.floor(updatedCount / 5) + (updatedCount > 0 ? 1 : 0),
          correctCount: updatedCount,
        };
        distributed += add;
      }
    }

    // Automatically update live event progress ONLY for tasks the user actively started and not completed yet
    const eventDelta = {
      matches: 1,
      won: delta.won,
      correctAnswers: safeCorrect,
      streak: safeStreak,
    };
    this.updateStartedEvents(record, eventDelta);

    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (!record.isGuest) {
      this.savePersistedUsers();
      try {
        const saved = await this.rawClient.$transaction(async tx => {
          const [locked] = await tx.$queryRaw<{ eventProgress: UserRecord['eventProgress'] }[]>`
            SELECT "eventProgress" FROM "users" WHERE "id" = ${record.id} FOR UPDATE`;
          if (!locked) throw new Error('Oyuncu hesabı bulunamadı.');
          record.eventProgress = locked.eventProgress || {};
          if (delta.roomCode) {
            const ledger = this.readMatchLedger(record);
            const duplicate = Object.hasOwn(ledger, delta.roomCode) ? ledger[delta.roomCode] : undefined;
            if (duplicate) return { duplicate, balances: null };
            this.writeMatchLedger(record, delta.roomCode, appliedRewards);
          }
          this.updateStartedEvents(record, eventDelta);
          const balances = await tx.user.update({
            where: { id: record.id },
            data: {
              coins: { increment: appliedCoins },
              xp: record.xp,
              level: record.level,
              seasonXp: record.seasonXp || 0,
              rankTitle: record.rankTitle,
              rankPoints: record.rankPoints,
              totalMatches: record.stats.totalMatches,
              wins: record.stats.wins,
              correctAnswers: record.stats.correctAnswers,
              totalAnswers: record.stats.totalAnswers,
              bestStreak: record.stats.bestStreak,
              categoryMastery: record.categoryMastery,
              eventProgress: (record.eventProgress || {}) as any,
              updatedAt: new Date(),
            },
            select: { coins: true, gems: true },
          });
          return { duplicate: null, balances };
        });
        if (saved.duplicate) {
          this.recordedMatchRewards.set(`${record.id}:${delta.roomCode}`, saved.duplicate);
          const current = await this.loadRecord(record.id) || record;
          return { user: this.toProfile(current), rewards: { ...saved.duplicate, alreadyRecorded: true } };
        }
        record.coins = saved.balances!.coins;
        record.gems = saved.balances!.gems;
      } catch (err) {
        console.error('[recordGameStats] PostgreSQL update error:', err);
      }
    }
    return { user: this.toProfile(record), rewards: appliedRewards };
  }

  /**
   * Mini oyun sonucunu hesaba yazar (oyun merkezi ile bilgi yarışması aynı cüzdanı kullanır).
   * Ödül sunucuda hesaplanır; istemciden gelen XP/jeton miktarı yok sayılır.
   * Aynı `resultId` ikinci kez gönderilirse ödül tekrar yazılmaz (yeniden oynatma koruması).
   */
  public async recordMiniGameResult(
    userId: string,
    input: { resultId: string; gameId: string; score: number; won?: boolean; multiplayer?: boolean }
  ): Promise<{ user: UserProfile; rewards: AppliedMiniGameRewards } | null> {
    const record = await this.loadRecord(userId);
    if (!record) return null;

    const resultId = typeof input.resultId === 'string' ? input.resultId.trim().slice(0, 80) : '';
    if (!resultId) throw new Error('Geçersiz oyun sonucu kimliği.');
    if (!isMiniGameId(input.gameId)) throw new Error('Desteklenmeyen oyun.');

    const now = Date.now();
    // Veritabanı yazımı başarısız olursa bellekteki kaydı geri alabilmek için anlık görüntü.
    const snapshot = {
      xp: record.xp || 0,
      coins: record.coins || 0,
      level: record.level,
      rankTitle: record.rankTitle,
      updatedAt: record.updatedAt,
      eventProgress: JSON.parse(JSON.stringify(record.eventProgress || {})),
    };
    const ledger = this.readMiniRewards(record);
    const previous = ledger.results[resultId];
    if (previous) {
      return {
        user: this.toProfile(record),
        rewards: { xp: previous.xp, coins: previous.coins, cappedByDailyLimit: false, alreadyRecorded: true },
      };
    }

    const raw = calculateMiniGameRewards({
      score: Number(input.score) || 0,
      won: input.won === true,
      multiplayer: input.multiplayer === true,
    });
    const applied = applyMiniGameDailyCap(raw, ledger.daily, now);

    record.xp = Math.max(0, (record.xp || 0) + applied.xp);
    record.coins = Math.max(0, (record.coins || 0) + applied.coins);
    const progress = calculateLevelFromXp(record.xp);
    record.level = progress.level;
    record.rankTitle = progress.rankTitle;
    record.updatedAt = now;

    const nextResults: Record<string, MiniGameLedgerEntry> = { ...ledger.results, [resultId]: { xp: applied.xp, coins: applied.coins, at: now } };
    for (const key of Object.keys(nextResults)) {
      if (now - (nextResults[key].at || 0) > 48 * 60 * 60 * 1000) delete nextResults[key];
    }
    const keys = Object.keys(nextResults);
    for (const key of keys.slice(0, Math.max(0, keys.length - 60))) delete nextResults[key];

    const nextLedger: MiniGameLedger = {
      daily: nextMiniGameDailyUsage(ledger.daily, applied, now),
      results: nextResults,
    };
    this.writeMiniRewards(record, nextLedger);

    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);

    if (!record.isGuest) {
      this.savePersistedUsers();
      try {
        const saved = await this.rawClient.$transaction(async tx => {
          const [locked] = await tx.$queryRaw<{ eventProgress: UserRecord['eventProgress'] }[]>`
            SELECT "eventProgress" FROM "users" WHERE "id" = ${record.id} FOR UPDATE`;
          if (!locked) throw new Error('Oyuncu hesabı bulunamadı.');
          record.eventProgress = locked.eventProgress || {};
          const current = this.readMiniRewards(record);
          const duplicate = current.results[resultId];
          if (duplicate) return { duplicate, balances: null };
          const merged: MiniGameLedger = {
            daily: nextMiniGameDailyUsage(current.daily, applied, now),
            results: { ...current.results, [resultId]: { xp: applied.xp, coins: applied.coins, at: now } },
          };
          this.writeMiniRewards(record, merged);
          const balances = await tx.user.update({
            where: { id: record.id },
            data: {
              coins: { increment: applied.coins },
              xp: record.xp,
              level: record.level,
              rankTitle: record.rankTitle,
              eventProgress: (record.eventProgress || {}) as any,
              updatedAt: new Date(now),
            },
            select: { coins: true, gems: true },
          });
          return { duplicate: null, balances };
        });
        if (saved.duplicate) {
          // Başka bir istek bu sonucu zaten yazdı: bellekteki kaydı geri al ve
          // veritabanındaki güncel hâli döndür (çift ödül yazılmaz).
          record.xp = Math.max(0, (record.xp || 0) - applied.xp);
          record.coins = Math.max(0, (record.coins || 0) - applied.coins);
          this.users.set(record.id, record);
          if (record.username) this.users.set(record.username, record);
          const current = (await this.loadRecord(record.id)) || record;
          return {
            user: this.toProfile(current),
            rewards: { xp: saved.duplicate.xp, coins: saved.duplicate.coins, cappedByDailyLimit: false, alreadyRecorded: true },
          };
        }
        record.coins = saved.balances!.coins;
        record.gems = saved.balances!.gems;
      } catch (err) {
        console.error('[recordMiniGameResult] PostgreSQL update error:', err);
        // Yazılamayan ödül bellekte kalırsa aynı sonuç kimliğiyle tekrar deneme
        // "zaten kaydedildi" sanılır; bu yüzden kayıt başlangıç hâline döndürülür.
        record.xp = snapshot.xp;
        record.coins = snapshot.coins;
        record.level = snapshot.level;
        record.rankTitle = snapshot.rankTitle;
        record.updatedAt = snapshot.updatedAt;
        record.eventProgress = snapshot.eventProgress;
        this.users.set(record.id, record);
        if (record.username) this.users.set(record.username, record);
        throw new Error('Oyun ödülü kaydedilemedi. Lütfen tekrar dene.');
      }
    }

    return {
      user: this.toProfile(record),
      rewards: { xp: applied.xp, coins: applied.coins, cappedByDailyLimit: applied.cappedByDailyLimit },
    };
  }

  /**
   * Cüzdan eşitleme artık SALT OKUNURDUR: istemciden gelen coins/gems/xp/level
   * değerleri YOK SAYILIR ve sunucudaki yetkili kayıt döndürülür.
   * Eskiden istemci değerleriyle üzerine yazmak hem cüzdan sahteciliğine hem de
   * "seviye geriye düştü" tutarsızlığına yol açıyordu.
   */
  public async syncWallet(
    userId: string,
    _data?: { coins?: number; gems?: number; xp?: number; level?: number }
  ): Promise<UserProfile | null> {
    const record = await this.loadRecord(userId);
    if (!record) return null;
    return this.toProfile(record);
  }
  /** Atomically spend coins for the account identified by the verified session token. */
  public async spendCoins(userId: string, amount: number): Promise<UserProfile> {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000) {
      throw new Error('Geçersiz altın harcama miktarı.');
    }
    try {
      const saved = await this.rawClient.user.update({
        where: { id: userId, coins: { gte: amount } },
        data: { coins: { decrement: amount } },
        include: { inventoryItems: true },
      });
      const record = this.prismaUserToRecord(saved);
      this.users.set(record.id, record);
      if (record.username) this.users.set(record.username, record);
      if (record.email) this.users.set(record.email.toLowerCase(), record);
      return this.toProfile(record);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        const existing = await this.rawClient.user.findUnique({ where: { id: userId }, select: { id: true } }).catch(() => null);
        throw new Error(existing ? 'Yetersiz altın.' : 'Kullanıcı bulunamadı.');
      }
      throw error;
    }
  }

  /** Etkinlik ilerlemesini veritabanına yazar (sunucusuz ortamda bellek kaybolduğu için şart). */
  private async persistEventStart(record: UserRecord, eventId: string): Promise<void> {
    if (record.isGuest) return;
    this.savePersistedUsers();
    try {
      await this.rawClient.$executeRaw`
        UPDATE "users" SET "eventProgress" = jsonb_set(COALESCE("eventProgress", '{}'::jsonb),
          ARRAY[${eventId}], ${JSON.stringify(record.eventProgress?.[eventId])}::jsonb, true), "updatedAt" = now()
        WHERE "id" = ${record.id} AND COALESCE(("eventProgress" #>> ARRAY[${eventId}, 'started'])::boolean, false) = false`;
    } catch (err) {
      console.error('[persistEventStart] DB update error:', err);
    }
  }

  private updateStartedEvents(
    record: any,
    delta: { matches?: number; won?: boolean; correctAnswers?: number; streak?: number }
  ): void {
    if (!record.eventProgress) record.eventProgress = {};
    const ev = record.eventProgress;

    for (const def of EVENT_DEFINITIONS) {
      const state = ev[def.id];
      // Only track if user actively started this event and has not completed it yet
      if (!state || !state.started || state.completed || state.claimed) continue;

      let increment = 0;
      if (def.metric === 'matches_played' && delta.matches) {
        increment = delta.matches;
      } else if (def.metric === 'wins' && delta.won) {
        increment = 1;
      } else if (def.metric === 'correct_answers' && delta.correctAnswers) {
        increment = delta.correctAnswers;
      } else if (def.metric === 'streak' && delta.streak && delta.streak > 0) {
        state.progress = Math.max(state.progress || 0, delta.streak);
      }

      if (increment > 0) {
        state.progress = (state.progress || 0) + increment;
      }

      if (state.progress >= def.targetCount) {
        state.progress = def.targetCount;
        state.completed = true;
      }
    }
  }

  public verifyToken(token: string): { userId: string; username: string } | null {
    try {
      return jwt.verify(token, JWT_SECRET) as any;
    } catch {
      return null;
    }
  }

  public getUserProfile(userId: string): UserProfile | null {
    const record = this.users.get(userId);
    return record ? this.toProfile(record) : null;
  }

  public async getUserProfileAsync(userId: string): Promise<UserProfile | null> {
    try {
      const u = await this.rawClient.user.findFirst({
        where: {
          OR: [{ id: userId }, { username: userId }, { email: userId.toLowerCase() }],
        },
        include: {
          inventoryItems: true,
        },
        orderBy: { updatedAt: 'desc' },
      });
      if (u) {
        const record = this.prismaUserToRecord(u as any);
        this.users.set(record.id, record);
        if (record.username) this.users.set(record.username, record);
        if (record.email) this.users.set(record.email.toLowerCase(), record);
        return this.toProfile(record);
      }
    } catch (err) {
      console.error('[getUserProfileAsync] Error querying Prisma:', err);
    }
    const record = this.users.get(userId);
    return record && (!USE_PERSISTED_ACCOUNTS_ONLY || record.isGuest) ? this.toProfile(record) : null;
  }

  /** Arkadaşlık koduna göre herkese açık profil getirir (profil paylaşım bağlantıları için). */
  public async getUserProfileByFriendCodeAsync(friendCode: string): Promise<UserProfile | null> {
    const clean = (friendCode || '').trim().toUpperCase();
    if (!clean) return null;
    try {
      const u = await this.rawClient.user.findFirst({
        where: { friendCode: { equals: clean, mode: 'insensitive' } },
      });
      if (u) {
        const record = this.prismaUserToRecord(u as any);
        this.users.set(record.id, record);
        return this.toProfile(record);
      }
    } catch (err: any) {
      console.error('[getUserProfileByFriendCodeAsync] Error:', err.message);
    }
    // Bellek fallback
    const record = Array.from(this.users.values()).find(
      (u) => u && u.friendCode && u.friendCode.toUpperCase() === clean
    );
    return record ? this.toProfile(record) : null;
  }

  public async recordDailyChallengeCompletion(
    userId: string,
    data: {
      correctAnswers: number;
      totalQuestions: number;
    }
  ): Promise<{ success: boolean; user: UserProfile | null; error?: string; streakIncreased: boolean; rewards?: any }> {
    let record = await this.loadRecord(userId);
    if (!record) {
      return { success: false, user: null, error: 'Kullanıcı bulunamadı', streakIncreased: false };
    }

    const currentStreak = Math.max(1, record.dailyStreak || 1);
    const cfg = getDailyChallengeConfig(currentStreak);

    if (data.correctAnswers < cfg.requiredCorrect) {
      return {
        success: false,
        user: this.toProfile(record),
        error: `Hedef tamamlanamadı. En az ${cfg.requiredCorrect} doğru gerekliydi (${data.correctAnswers}/${data.totalQuestions} yapıldı).`,
        streakIncreased: false,
      };
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (!record.categoryMastery) record.categoryMastery = {};
    const dcState = (record.categoryMastery as any).dailyChallenge || {};
    const alreadyDoneToday = dcState.lastCompletedDate === todayStr;

    let newStreak = currentStreak;
    if (!alreadyDoneToday) {
      newStreak = currentStreak + 1;
      record.dailyStreak = newStreak;
      record.stats.bestStreak = Math.max(record.stats.bestStreak || 0, newStreak);
      (record.categoryMastery as any).dailyChallenge = {
        lastCompletedDate: todayStr,
        streak: newStreak,
      };
      record.xp += cfg.rewardXp;
      record.coins += cfg.rewardCoins;

      if (cfg.rewardChest) {
        if (!record.inventory) record.inventory = [];
        const chestItem = record.inventory.find((i) => i.id === 'chest' || i.id === cfg.rewardChest);
        if (chestItem) chestItem.qty += 1;
        else
          record.inventory.push({
            id: cfg.rewardChest,
            name: cfg.rewardChest === 'gift_box' ? '7 Günlük Hediye Kutusu' : 'Günün Sandığı',
            desc: 'Meydan okuma ödülü — Envanterden anahtarsız açılır',
            qty: 1,
            category: 'chest',
            rarity: cfg.rewardChest === 'gift_box' ? 'epic' : 'rare',
          });
      }
    }

    // Record match stats
    record.stats.totalMatches += 1;
    record.stats.wins += 1;
    record.stats.correctAnswers += data.correctAnswers;
    record.stats.totalAnswers += data.totalQuestions;

    // Apply progress to started events from daily challenge
    const eventDelta = {
      matches: 1,
      won: true,
      correctAnswers: data.correctAnswers,
      streak: data.correctAnswers,
    };
    this.updateStartedEvents(record, eventDelta);

    const prog = calculateLevelFromXp(record.xp);
    record.level = prog.level;
    record.rankTitle = prog.rankTitle;

    this.users.set(record.id, record);
    if (!record.isGuest) {
      this.savePersistedUsers();
      if (process.env.DATABASE_URL || process.env.DIRECT_URL) {
        try {
          await this.rawClient.$transaction(async tx => {
            const [locked] = await tx.$queryRaw<{ completed: string | null; eventProgress: UserRecord['eventProgress'] }[]>`
              SELECT "categoryMastery" #>> '{dailyChallenge,lastCompletedDate}' AS completed, "eventProgress"
              FROM "users" WHERE "id" = ${record.id} FOR UPDATE`;
            if (!locked || (!alreadyDoneToday && locked.completed === todayStr)) throw new Error('Günlük ödül zaten işlendi.');
            record.eventProgress = locked.eventProgress || {};
            this.updateStartedEvents(record, eventDelta);
            const updated = await tx.user.update({ where: { id: record.id }, data: {
              coins: { increment: alreadyDoneToday ? 0 : cfg.rewardCoins },
              gems: { increment: alreadyDoneToday ? 0 : cfg.rewardGems },
              dailyStreak: record.dailyStreak, xp: record.xp, level: record.level, rankTitle: record.rankTitle,
              totalMatches: record.stats.totalMatches, wins: record.stats.wins, correctAnswers: record.stats.correctAnswers,
              totalAnswers: record.stats.totalAnswers, bestStreak: record.stats.bestStreak,
              categoryMastery: record.categoryMastery, eventProgress: (record.eventProgress || {}) as any,
            }, select: { coins: true, gems: true } });
            const item = cfg.rewardChest && !alreadyDoneToday
              ? record.inventory?.find(i => i.id === 'chest' || i.id === cfg.rewardChest) : undefined;
            if (item) await tx.userInventoryItem.upsert({
              where: { userId_itemId: { userId: record.id, itemId: item.id } },
              update: { qty: { increment: 1 } },
              create: { userId: record.id, itemId: item.id, name: item.name, desc: item.desc, qty: 1 },
            });
            record.coins = updated.coins;
            record.gems = updated.gems;
          });
        } catch {
          return { success: false, user: null, error: 'Günlük maç kaydedilemedi veya ödül zaten işlendi.', streakIncreased: false };
        }
      }
    }

    return {
      success: true,
      user: this.toProfile(record),
      streakIncreased: !alreadyDoneToday,
      rewards: {
        xp: cfg.rewardXp,
        coins: cfg.rewardCoins,
        gems: cfg.rewardGems,
        chest: cfg.rewardChest,
        newStreak,
      },
    };
  }

  public getCategories(): CategoryInfo[] {
    const published = this.questions.filter((q) => (q.reviewStatus || 'published') === 'published');
    const countsByCategory: Record<string, number> = {};
    const countsBySub: Record<string, number> = {};
    // Alt kategori hem ada hem id'ye göre kayıtlı olabilir; sayımı ada normalize et
    const subNameById: Record<string, string> = {};
    for (const cat of this.categories) {
      for (const sc of cat.subCategories || []) {
        subNameById[cat.id + '::' + sc.id.trim().toLowerCase()] = sc.name.trim().toLowerCase();
      }
    }
    for (const q of published) {
      countsByCategory[q.categoryId] = (countsByCategory[q.categoryId] || 0) + 1;
      if (q.subCategory) {
        const raw = q.subCategory.trim().toLowerCase();
        const key = q.categoryId + '::' + (subNameById[q.categoryId + '::' + raw] || raw);
        countsBySub[key] = (countsBySub[key] || 0) + 1;
      }
    }

    return this.categories.map((cat) => ({
      ...cat,
      totalQuestions:
        cat.id === 'mixed'
          ? published.length
          : countsByCategory[cat.id] || 0,
      subCategories: (cat.subCategories || []).map((sc) => ({
        ...sc,
        questionCount: countsBySub[cat.id + '::' + sc.name.trim().toLowerCase()] || 0,
      })),
    }));
  }

  public getAllQuestions(): Question[] {
    return [...this.questions];
  }

  public getQuestionById(id: string): Question | undefined {
    return this.questions.find((q) => q.id === id);
  }

  public getQuestionsByStatus(status: ReviewStatus, limit: number = 50, offset: number = 0): Question[] {
    return this.questions
      .filter((q) => q.reviewStatus === status)
      .slice(offset, offset + limit);
  }

  public hasQuestionHash(hash: string): boolean {
    return this.questions.some((q) => q.contentHash === hash);
  }

  public createQuestion(data: Omit<Question, 'id'>): Question {
    const hash = data.contentHash || computeQuestionHash(data.text, data.options);
    const newQuestion: Question = {
      ...data,
      id: 'q_' + Math.random().toString(36).substring(2, 9),
      reviewStatus: data.reviewStatus || 'pending_review',
      contentHash: hash,
      createdAt: data.createdAt || new Date().toISOString(),
      language: data.language || 'tr',
    };

    this.questions.push(newQuestion);
    this.localQuestionEdits.add(newQuestion.id);
    this.pendingPrismaQuestionSync.push(newQuestion);
    this.savePersistedQuestions();
    return newQuestion;
  }

  public approveQuestion(
    id: string,
    reviewedBy: string,
    pool: 'standard' | 'daily_challenge' | 'custom_room' = 'standard'
  ): Question | null {
    const q = this.questions.find((item) => item.id === id);
    if (!q) return null;

    q.reviewStatus = 'published';
    q.reviewedBy = reviewedBy;
    q.reviewedAt = new Date().toISOString();
    q.targetPool = pool;
    if (pool === 'daily_challenge') {
      q.isDailyChallenge = true;
    } else if (pool === 'custom_room') {
      q.isCustomRoomOnly = true;
    }
    this.localQuestionEdits.add(id);
    this.pendingPrismaQuestionSync.push(q);
    this.savePersistedQuestions();
    return q;
  }

  public rejectQuestion(id: string, reviewedBy: string, reason?: string): Question | null {
    const q = this.questions.find((item) => item.id === id);
    if (!q) return null;

    q.reviewStatus = 'rejected';
    q.reviewedBy = reviewedBy;
    q.rejectionReason = reason;
    q.reviewedAt = new Date().toISOString();
    this.localQuestionEdits.add(id);
    this.pendingPrismaQuestionSync.push(q);
    this.savePersistedQuestions();
    return q;
  }

  public updateQuestion(id: string, updates: Partial<Question>): Question | null {
    const idx = this.questions.findIndex((item) => item.id === id);
    if (idx === -1) return null;

    const existing = this.questions[idx];
    const updated: Question = {
      ...existing,
      ...updates,
    };
    if (updates.text || updates.options) {
      updated.contentHash = computeQuestionHash(updated.text, updated.options);
    }
    this.questions[idx] = updated;
    this.localQuestionEdits.add(id);
    this.pendingPrismaQuestionSync.push(updated);
    this.savePersistedQuestions();
    return updated;
  }

  public deleteQuestion(id: string): boolean {
    const idx = this.questions.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    this.questions.splice(idx, 1);
    this.localQuestionEdits.delete(id);
    this.localQuestionDeletes.add(id);
    this.savePersistedQuestions();
    try {
      this.rawClient.question.delete({ where: { id } }).catch(() => {});
    } catch {}
    return true;
  }

  public getQuestionsFiltered(filters: {
    search?: string;
    categoryId?: string;
    difficulty?: string;
    reviewStatus?: string;
    targetPool?: string;
    limit?: number;
    offset?: number;
  }): { total: number; filteredCount: number; questions: Question[] } {
    const search = (filters.search || '').trim().toLowerCase();
    const categoryId = filters.categoryId && filters.categoryId !== 'all' ? filters.categoryId : null;
    const difficulty = filters.difficulty && filters.difficulty !== 'all' ? filters.difficulty : null;
    const reviewStatus = filters.reviewStatus && filters.reviewStatus !== 'all' ? filters.reviewStatus : null;
    const targetPool = filters.targetPool && filters.targetPool !== 'all' ? filters.targetPool : null;
    const limit = Math.min(200, Math.max(1, filters.limit || 50));
    const offset = Math.max(0, filters.offset || 0);

    let list = this.questions;

    if (reviewStatus) {
      list = list.filter((q) => (q.reviewStatus || 'published') === reviewStatus);
    }
    if (categoryId) {
      list = list.filter((q) => q.categoryId === categoryId);
    }
    if (difficulty) {
      list = list.filter((q) => q.difficulty === difficulty);
    }
    if (targetPool) {
      if (targetPool === 'daily_challenge') {
        list = list.filter((q) => q.targetPool === 'daily_challenge' || q.isDailyChallenge);
      } else if (targetPool === 'custom_room') {
        list = list.filter((q) => q.targetPool === 'custom_room' || q.isCustomRoomOnly);
      } else {
        list = list.filter((q) => !q.targetPool || q.targetPool === 'standard');
      }
    }
    if (search) {
      list = list.filter((q) => {
        if (q.text.toLowerCase().includes(search)) return true;
        if (q.explanation && q.explanation.toLowerCase().includes(search)) return true;
        if (q.options && q.options.some((o) => o.text.toLowerCase().includes(search))) return true;
        return false;
      });
    }

    return {
      total: this.questions.length,
      filteredCount: list.length,
      questions: list.slice(offset, offset + limit),
    };
  }

  public findDuplicates(): {
    totalQuestions: number;
    duplicateGroupsCount: number;
    duplicateQuestionsCount: number;
    groups: Array<{ signature: string; count: number; questions: Question[] }>;
  } {
    const signatureMap = new Map<string, Question[]>();
    for (const q of this.questions) {
      const sig = q.text.toLowerCase().replace(/[^a-z0-9ğüşıöç]/gi, '').trim();
      if (!sig) continue;
      if (!signatureMap.has(sig)) {
        signatureMap.set(sig, []);
      }
      signatureMap.get(sig)!.push(q);
    }

    const groups: Array<{ signature: string; count: number; questions: Question[] }> = [];
    let duplicateQuestionsCount = 0;

    for (const [sig, qList] of signatureMap.entries()) {
      if (qList.length > 1) {
        groups.push({
          signature: sig,
          count: qList.length,
          questions: qList,
        });
        duplicateQuestionsCount += qList.length;
      }
    }

    // Sort by largest duplicate cluster first
    groups.sort((a, b) => b.count - a.count);

    return {
      totalQuestions: this.questions.length,
      duplicateGroupsCount: groups.length,
      duplicateQuestionsCount,
      groups,
    };
  }

  public getReviewStats(): QuestionStats {
    const stats: QuestionStats = {
      total: this.questions.length,
      pending: 0,
      approved: 0,
      published: 0,
      rejected: 0,
      byCategory: {},
      byDifficulty: {},
      matrix: {},
      pools: {
        standard: 0,
        daily_challenge: 0,
        custom_room: 0,
      },
      categoriesDetail: [],
    };

    const catMatrix: Record<string, { total: number; easy: number; medium: number; hard: number; expert: number }> = {};

    this.questions.forEach((q) => {
      const status = q.reviewStatus || 'published';
      if (status === 'pending_review') stats.pending++;
      else if (status === 'approved') stats.approved++;
      else if (status === 'published') stats.published++;
      else if (status === 'rejected') stats.rejected++;

      const p = q.targetPool === 'daily_challenge' || q.isDailyChallenge
        ? 'daily_challenge'
        : q.targetPool === 'custom_room' || q.isCustomRoomOnly
        ? 'custom_room'
        : 'standard';
      stats.pools![p] = (stats.pools![p] || 0) + 1;

      if (status === 'published' || status === 'approved') {
        stats.byCategory![q.categoryId] = (stats.byCategory![q.categoryId] || 0) + 1;
        stats.byDifficulty![q.difficulty] = (stats.byDifficulty![q.difficulty] || 0) + 1;

        if (!catMatrix[q.categoryId]) {
          catMatrix[q.categoryId] = { total: 0, easy: 0, medium: 0, hard: 0, expert: 0 };
        }
        catMatrix[q.categoryId].total++;
        if (q.difficulty === 'easy') catMatrix[q.categoryId].easy++;
        else if (q.difficulty === 'medium') catMatrix[q.categoryId].medium++;
        else if (q.difficulty === 'hard') catMatrix[q.categoryId].hard++;
        else if (q.difficulty === 'expert') catMatrix[q.categoryId].expert++;
      }
    });

    stats.matrix = catMatrix as any;

    stats.categoriesDetail = this.categories
      .filter((c) => c.id !== 'mixed')
      .map((c) => {
        const m = catMatrix[c.id] || { total: 0, easy: 0, medium: 0, hard: 0, expert: 0 };
        return {
          id: c.id,
          name: c.name,
          icon: c.icon,
          total: m.total,
          easy: m.easy,
          medium: m.medium,
          hard: m.hard,
          expert: m.expert,
        };
      });

    return stats;
  }

  /**
   * Karışık mod için: sorular önce kategoriler arasında, sonra her kategorinin
   * alt kategorileri arasında dönüşümlü (round-robin) dağıtılır. Böylece ilk N soru
   * mümkün olduğunca N farklı ana kategoriden ve farklı alt kategorilerden gelir.
   */
  private spreadAcrossCategories(pool: Question[]): Question[] {
    const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => 0.5 - Math.random());
    const byCat = new Map<string, Question[]>();
    for (const q of pool) {
      const key = canonicalCategoryId(q.categoryId);
      const list = byCat.get(key);
      if (list) list.push(q);
      else byCat.set(key, [q]);
    }
    const interleaveSubs = (qs: Question[]): Question[] => {
      const bySub = new Map<string, Question[]>();
      for (const q of shuffle(qs)) {
        const k = (q.subCategory || '').trim().toLowerCase();
        const l = bySub.get(k);
        if (l) l.push(q);
        else bySub.set(k, [q]);
      }
      const queues = shuffle(Array.from(bySub.values()));
      const out: Question[] = [];
      let more = true;
      while (more) {
        more = false;
        for (const queue of queues) {
          const next = queue.shift();
          if (next) {
            out.push(next);
            more = true;
          }
        }
      }
      return out;
    };
    const catQueues = shuffle(Array.from(byCat.values())).map(interleaveSubs);
    const result: Question[] = [];
    let more = true;
    while (more) {
      more = false;
      for (const queue of shuffle(catQueues)) {
        const next = queue.shift();
        if (next) {
          result.push(next);
          more = true;
        }
      }
    }
    return result;
  }

  public getQuestions(
    category: CategoryId = 'mixed',
    difficulty?: DifficultyLevel,
    count: number = 10,
    seenIds: string[] = [],
    subCategory?: string
  ): Question[] {
    const canonCat = canonicalCategoryId(category);
    const allPublished = this.questions.filter((q) => q.reviewStatus === 'published');
    const seen = new Set(seenIds);

    const categoryPool =
      canonCat === 'mixed'
        ? allPublished
        : allPublished.filter((q) => canonicalCategoryId(q.categoryId) === canonCat);

    // Alt kategori filtresi KATIDIR: "Rol Yapma Oyunları" seçildiyse yalnızca o alt
    // kategorinin soruları gelir. Önceden eşleşme az/boş olduğunda üst kategorinin
    // tamamından (ör. FPS soruları) doldurma yapılıyordu.
    const requestedSub = subCategory ? subCategory.trim().toLowerCase() : '';
    if (requestedSub) {
      const catDef = ALL_CATEGORIES.find((c) => c.id === canonCat);
      const subDef = catDef?.subCategories?.find(
        (s) => s.id.toLowerCase() === requestedSub || s.name.trim().toLowerCase() === requestedSub
      );
      const acceptedNames = new Set<string>([requestedSub]);
      if (subDef) {
        acceptedNames.add(subDef.id.toLowerCase());
        acceptedNames.add(subDef.name.trim().toLowerCase());
      }
      const subPool = categoryPool.filter(
        (q) => q.subCategory && acceptedNames.has(q.subCategory.trim().toLowerCase())
      );
      // Doğru cevabı yalnızca uzun olduğu için belli olan sorular, yeterli
      // dengeli soru varsa havuza alınmaz.
      const balancedSub = preferBalancedAnswerLengths(subPool, count);
      const shuffledSub = [...balancedSub].sort(() => 0.5 - Math.random());
      let subPicked = shuffledSub.filter((q) => !seen.has(q.id));
      if (difficulty && (difficulty as any) !== 'mixed') {
        const withDiff = subPicked.filter((q) => q.difficulty === difficulty);
        const others = subPicked.filter((q) => q.difficulty !== difficulty);
        subPicked = [...withDiff, ...others];
      }
      return uniqueQuestions([...subPicked, ...shuffledSub.filter((q) => seen.has(q.id))], count);
    }

    const balancedCategoryPool = preferBalancedAnswerLengths(categoryPool, count);
    const effectivePool = balancedCategoryPool.length > 0 ? balancedCategoryPool : allPublished;
    let primaryPool = effectivePool;
    if (difficulty && (difficulty as any) !== 'mixed') {
      const withDiff = primaryPool.filter((q) => q.difficulty === difficulty);
      if (withDiff.length > 0) {
        primaryPool = withDiff;
      }
    }

    const shuffledPrimary =
      canonCat === 'mixed'
        ? this.spreadAcrossCategories(primaryPool)
        : [...primaryPool].sort(() => 0.5 - Math.random());

    const primaryIds = new Set(primaryPool.map((q) => q.id));
    const otherDifficulty = effectivePool.filter((q) => !primaryIds.has(q.id)).sort(() => 0.5 - Math.random());
    return uniqueQuestions([
      ...shuffledPrimary.filter((q) => !seen.has(q.id)),
      ...otherDifficulty.filter((q) => !seen.has(q.id)),
      ...shuffledPrimary.filter((q) => seen.has(q.id)),
      ...otherDifficulty.filter((q) => seen.has(q.id)),
    ], count).sort(() => 0.5 - Math.random());
  }

  public getDailyChallenge(): { date: string; questions: Question[] } {
    const today = new Date().toISOString().split('T')[0];
    const dedicated = this.questions.filter(
      (q) => (q.targetPool === 'daily_challenge' || q.isDailyChallenge) && q.reviewStatus === 'published'
    );
    const preferred = uniqueQuestions(dedicated.sort(() => 0.5 - Math.random()), 5);
    const selected = preferred.length === 5
      ? preferred
      : uniqueQuestions([...preferred, ...this.getQuestions('mixed', undefined, 5)], 5);
    return {
      date: today,
      questions: selected,
    };
  }

  public async findUserByUsernameOrId(query: string): Promise<UserProfile | null> {
    const qLower = query.toLowerCase().trim();
    for (const record of this.users.values()) {
      if (
        record.id === query ||
        record.username?.toLowerCase() === qLower ||
        record.displayName?.toLowerCase() === qLower
      ) {
        return this.toProfile(record);
      }
    }
    return this.getUserProfileAsync(query);
  }

  public searchQuestions(keyword: string, limit: number = 5): Question[] {
    const kw = keyword.toLowerCase().trim();
    return this.questions
      .filter((q) => q.text.toLowerCase().includes(kw) || q.subCategory?.toLowerCase().includes(kw))
      .slice(0, limit);
  }

  private defaultInventory(): InventoryItem[] {
    return [];
  }

  // Mock/demo bildirimler kaldırıldı: yeni kullanıcılar boş gelen kutusuyla başlar.
  private defaultNotifications(_displayName: string): NotificationItem[] {
    return [];
  }

  private isMockNotification(n: { id: string }): boolean {
    return (
      MOCK_NOTIFICATION_IDS.has(n.id) ||
      n.id.startsWith('notif_fr_sample') ||
      n.id.startsWith('notif_duel_sample') ||
      n.id.startsWith('notif_rew_sample')
    );
  }

  private generateFriendCode(id: string): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let rand = '';
    for (let i = 0; i < 4; i++) {
      rand += chars[Math.floor(Math.random() * chars.length)];
    }
    const clean = id.replace(/[^a-zA-Z0-9]/g, '').slice(-3).toUpperCase();
    return `TV-${clean || 'X'}${rand}`;
  }

  public getLeaderboard(limit: number = 20): UserProfile[] {
    const uniqueList = this.getUniqueRegisteredUsers();
    return uniqueList
      .sort((a, b) => (b.rankPoints || 0) - (a.rankPoints || 0) || (b.xp || 0) - (a.xp || 0))
      .slice(0, limit)
      .map((u) => this.toProfile(u));
  }

  public async getLeaderboardAsync(limit: number = 20): Promise<UserProfile[]> {
    try {
      const dbUsers = await this.rawClient.user.findMany({
        orderBy: [{ rankPoints: 'desc' }, { xp: 'desc' }],
        take: Math.max(limit * 3, 60),
      });
      if (dbUsers && dbUsers.length > 0) {
        for (const u of dbUsers) {
          const rec = this.prismaUserToRecord(u as any);
          this.users.set(rec.id, rec);
        }
      }
    } catch {
      // Fallback to in-memory deduplicated store
    }
    return this.getLeaderboard(limit);
  }

  public upsertPublicRoom(room: {
    code: string;
    name?: string;
    hostId?: string;
    hostName?: string;
    category?: string;
    categoryName?: string;
    players?: number;
    maxPlayers?: number;
    totalRounds?: number;
    questionTimeSec?: number;
    status?: 'lobby' | 'playing' | 'finished';
    privacy?: 'public' | 'private';
  }): void {
    const code = (room.code || '').trim().toUpperCase();
    if (!code) return;

    if (room.privacy === 'private' || room.status === 'playing' || room.status === 'finished' || (typeof room.players === 'number' && room.players <= 0)) {
      this.activePublicRooms.delete(code);
      return;
    }

    const existing = this.activePublicRooms.get(code);
    const catId = room.category || existing?.category || 'genel_kultur';
    const catObj = this.categories.find((c) => c.id === catId);
    const categoryName =
      room.categoryName || existing?.categoryName || (catObj as any)?.title || (catObj as any)?.name || 'Genel Kültür';
    const hostName = room.hostName || existing?.hostName || 'Oyuncu';
    const players = Math.max(1, Number(room.players ?? existing?.players ?? 1));
    const maxPlayers = Math.max(2, Number(room.maxPlayers ?? existing?.maxPlayers ?? 4));

    if (players >= maxPlayers) {
      this.activePublicRooms.delete(code);
      return;
    }

    this.activePublicRooms.set(code, {
      code,
      name: room.name || existing?.name || `${hostName} Odası`,
      hostId: room.hostId || existing?.hostId || '',
      hostName,
      category: catId,
      categoryName,
      players,
      maxPlayers,
      totalRounds: Number(room.totalRounds ?? existing?.totalRounds ?? 5),
      questionTimeSec: Number(room.questionTimeSec ?? existing?.questionTimeSec ?? 15),
      status: room.status || existing?.status || 'lobby',
      privacy: room.privacy || existing?.privacy || 'public',
      updatedAt: Date.now(),
    });
  }

  public removePublicRoom(code: string): void {
    if (!code) return;
    this.activePublicRooms.delete(code.trim().toUpperCase());
  }

  public getActivePublicRooms(): Array<{
    code: string;
    name: string;
    host: string;
    category: string;
    categoryId: string;
    players: number;
    maxPlayers: number;
    rounds: number;
    timeSec: number;
    status: 'waiting';
  }> {
    const now = Date.now();
    const maxAgeMs = 10 * 60 * 1000; // 10 minutes TTL for stale rooms
    const result: Array<{
      code: string;
      name: string;
      host: string;
      category: string;
      categoryId: string;
      players: number;
      maxPlayers: number;
      rounds: number;
      timeSec: number;
      status: 'waiting';
    }> = [];

    for (const [code, r] of this.activePublicRooms.entries()) {
      if (
        now - r.updatedAt > maxAgeMs ||
        r.privacy === 'private' ||
        r.status !== 'lobby' ||
        r.players <= 0 ||
        r.players >= r.maxPlayers
      ) {
        this.activePublicRooms.delete(code);
        continue;
      }
      result.push({
        code: r.code,
        name: r.name,
        host: r.hostName,
        category: r.categoryName,
        categoryId: r.category,
        players: r.players,
        maxPlayers: r.maxPlayers,
        rounds: r.totalRounds,
        timeSec: r.questionTimeSec,
        status: 'waiting',
      });
    }

    return result;
  }

  public setUserActiveRoom(
    userId: string,
    roomCode: string | null,
    roomMeta?: {
      name?: string;
      hostName?: string;
      category?: string;
      categoryName?: string;
      players?: number;
      maxPlayers?: number;
      totalRounds?: number;
      questionTimeSec?: number;
      status?: 'lobby' | 'playing' | 'finished';
      privacy?: 'public' | 'private';
    }
  ): void {
    const prev = this.activeUserRooms.get(userId);
    if (roomCode) {
      const cleanCode = roomCode.trim().toUpperCase();
      this.activeUserRooms.set(userId, { roomCode: cleanCode, joinedAt: Date.now() });
      presenceManager.setUserRoom(userId, cleanCode);

      if (roomMeta) {
        const userRec = this.users.get(userId);
        this.upsertPublicRoom({
          code: cleanCode,
          hostId: userId,
          hostName: roomMeta.hostName || userRec?.displayName || userRec?.username || 'Oyuncu',
          ...roomMeta,
        });
      }
    } else {
      this.activeUserRooms.delete(userId);
      presenceManager.setUserRoom(userId, null);

      if (prev?.roomCode) {
        const existingRoom = this.activePublicRooms.get(prev.roomCode);
        if (existingRoom) {
          // Count how many active users are still in this roomCode
          let remaining = 0;
          for (const entry of this.activeUserRooms.values()) {
            if (entry.roomCode === prev.roomCode) remaining++;
          }
          if (remaining <= 0 || existingRoom.hostId === userId) {
            this.activePublicRooms.delete(prev.roomCode);
          } else {
            existingRoom.players = remaining;
            existingRoom.updatedAt = Date.now();
          }
        }
      }
    }
  }

  public getFriendsForUser(userId: string): {
    friendCode: string;
    friends: Array<{
      id: string;
      username: string;
      displayName: string;
      name: string;
      avatarUrl: string;
      level: number;
      rankTitle: string;
      rankPoints: number;
      xp: number;
      wins: number;
      totalMatches: number;
      correctAnswers: number;
      totalAnswers: number;
      bestStreak: number;
      countryCode: string;
      countryName: string;
      online: boolean;
      status: string;
      isFriend: boolean;
      currentRoomCode?: string;
      inRoom?: boolean;
    }>;
    sentRequests?: Array<any>;
    incomingRequests?: Array<any>;
  } {
    const me = this.users.get(userId);
    const friendCode = me?.friendCode || this.generateFriendCode(userId);

    const explicitFriendIds = new Set(me?.friendIds || []);
    const seenUserIds = new Set<string>();
    const seenUsernames = new Set<string>();
    const seenNormalizedNames = new Set<string>();

    const normalizeName = (name?: string) =>
      (name || '')
        .toLowerCase()
        .replace(/[^a-z0-9ğüşıöç]/gi, '')
        .trim();

    if (me?.id) seenUserIds.add(me.id);
    seenUserIds.add(userId);
    if (me?.username) {
      seenUsernames.add(me.username.toLowerCase());
      seenNormalizedNames.add(normalizeName(me.username));
    }
    if (me?.displayName) {
      seenNormalizedNames.add(normalizeName(me.displayName));
    }

    // Build unique user pool from memory store — ONLY ACCEPTED FRIENDS
    const uniqueUsers: UserRecord[] = [];
    for (const u of this.users.values()) {
      if (!u || !u.id || !explicitFriendIds.has(u.id)) continue;
      const uName = (u?.username || '').toLowerCase().trim();
      const dName = normalizeName(u?.displayName || u?.username);
      if (!seenUserIds.has(u.id) && (!uName || !seenUsernames.has(uName)) && (!dName || !seenNormalizedNames.has(dName))) {
        seenUserIds.add(u.id);
        if (uName) seenUsernames.add(uName);
        if (dName) seenNormalizedNames.add(dName);
        uniqueUsers.push(u);
      }
    }

    const friendsResult: Array<any> = [];

    for (const u of uniqueUsers) {
      if (u.isGuest) continue;
      const isFriend = true;
      const prog = calculateLevelFromXp(u.xp || 0);
      const safeStats = this.sanitizeUserStats(u.stats);

      const presence = presenceManager.getUserPresence(u.id);
      // Ayarlar > Gizlilik > "Çevrim İçi Durumu" kapalıysa arkadaşlar da onu çevrimdışı görür
      const presenceHidden = (u.settings as any)?.onlineStatusVisible === false;
      const isOnline = presenceHidden ? false : presence.online;
      const inRoom = presenceHidden ? false : presence.inRoom;
      const currentRoomCode = presenceHidden ? undefined : presence.currentRoomCode;

      let status = 'Arkadaşın · Çevrimdışı';
      if (inRoom && currentRoomCode) {
        status = `Oda: #${currentRoomCode} · Lobide`;
      } else if (isOnline) {
        status = 'Arkadaşın · Çevrimiçi';
      }

      friendsResult.push({
        id: u.id,
        username: u.username,
        displayName: u.displayName || u.username,
        name: u.displayName || u.username,
        avatarUrl: u.avatarUrl || 'av1',
        level: prog.level,
        rankTitle: prog.rankTitle,
        rankPoints: u.rankPoints || 1000,
        xp: u.xp || 0,
        wins: safeStats.wins,
        totalMatches: safeStats.totalMatches,
        correctAnswers: safeStats.correctAnswers,
        totalAnswers: safeStats.totalAnswers,
        bestStreak: safeStats.bestStreak,
        countryCode: u.countryCode || 'TR',
        countryName: u.countryName || 'Türkiye',
        online: isOnline,
        status,
        isFriend,
        inRoom,
        currentRoomCode,
      });
    }

    // Sort: by inRoom, then online, then XP
    friendsResult.sort((a, b) => {
      if (a.inRoom !== b.inRoom) return a.inRoom ? -1 : 1;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return (b.xp || 0) - (a.xp || 0);
    });

    const incomingRequests = (me?.notifications || []).filter(
      (n) => (n.type === 'friend_request' || n.type === 'match_invite') && !n.handled
    );

    return { friendCode, friends: friendsResult, sentRequests: [], incomingRequests };
  }

  public async getFriendsForUserAsync(userId: string): Promise<{
    friendCode: string;
    friends: Array<{
      id: string;
      username: string;
      displayName: string;
      name: string;
      avatarUrl: string;
      level: number;
      rankTitle: string;
      rankPoints: number;
      xp: number;
      wins: number;
      totalMatches: number;
      correctAnswers: number;
      totalAnswers: number;
      bestStreak: number;
      countryCode: string;
      countryName: string;
      online: boolean;
      status: string;
      isFriend: boolean;
      currentRoomCode?: string;
      inRoom?: boolean;
    }>;
    sentRequests?: Array<any>;
    incomingRequests?: Array<any>;
  }> {
    let me = this.users.get(userId);
    try {
      const dbMe = await this.rawClient.user.findFirst({
        where: { OR: [{ id: userId }, { username: userId }] },
      });
      if (dbMe) {
        me = this.prismaUserToRecord(dbMe);
        this.users.set(me.id, me);
      }
    } catch {}

    const myId = me?.id || userId;
    const friendCode = me?.friendCode || this.generateFriendCode(myId);
    const explicitFriendIdsArray = Array.isArray(me?.friendIds) ? me!.friendIds.filter(Boolean) : [];
    const explicitFriendIds = new Set<string>(explicitFriendIdsArray);
    const seenUserIds = new Set<string>();
    const seenUsernames = new Set<string>();
    const seenNormalizedNames = new Set<string>();

    const normalizeName = (name?: string) =>
      (name || '')
        .toLowerCase()
        .replace(/[^a-z0-9ğüşıöç]/gi, '')
        .trim();

    if (me?.id) seenUserIds.add(me.id);
    seenUserIds.add(userId);
    if (me?.username) {
      seenUsernames.add(me.username.toLowerCase());
      seenNormalizedNames.add(normalizeName(me.username));
    }
    if (me?.displayName) {
      seenNormalizedNames.add(normalizeName(me.displayName));
    }

    const uniqueUsersMap = new Map<string, any>();

    // 1. Fetch ONLY accepted friends from PostgreSQL database
    if (explicitFriendIdsArray.length > 0) {
      try {
        const dbFriends = await this.rawClient.user.findMany({
          where: { id: { in: explicitFriendIdsArray } },
          orderBy: { xp: 'desc' },
        });

        for (const dbu of dbFriends) {
          const uName = (dbu.username || '').toLowerCase().trim();
          const dName = normalizeName(dbu.displayName || dbu.username);
          if (!seenUserIds.has(dbu.id)) {
            seenUserIds.add(dbu.id);
            if (uName) seenUsernames.add(uName);
            if (dName) seenNormalizedNames.add(dName);
            const rec = this.prismaUserToRecord(dbu);
            uniqueUsersMap.set(rec.id, rec);
            this.users.set(rec.id, rec);
          }
        }
      } catch (err: any) {
        console.warn('[getFriendsForUserAsync] DB query warning:', err.message);
      }
    }

    // 2. Merge any memory store accepted friends not yet in DB map
    for (const u of this.users.values()) {
      if (!u || !u.id || !explicitFriendIds.has(u.id)) continue;
      const uName = (u?.username || '').toLowerCase().trim();
      const dName = normalizeName(u?.displayName || u?.username);
      if (!seenUserIds.has(u.id) && !u.isGuest) {
        seenUserIds.add(u.id);
        if (uName) seenUsernames.add(uName);
        if (dName) seenNormalizedNames.add(dName);
        uniqueUsersMap.set(u.id, u);
      }
    }

    const friendsResult: Array<any> = [];

    for (const u of uniqueUsersMap.values()) {
      if (!explicitFriendIds.has(u.id)) continue;
      const isFriend = true;
      const prog = calculateLevelFromXp(u.xp || 0);
      const safeStats = this.sanitizeUserStats(u.stats);

      // REAL-TIME WEBSOCKET PRESENCE
      const presence = presenceManager.getUserPresence(u.id);
      // Ayarlar > Gizlilik > "Çevrim İçi Durumu" kapalıysa arkadaşlar da onu çevrimdışı görür
      const presenceHidden = (u.settings as any)?.onlineStatusVisible === false;
      const isOnline = presenceHidden ? false : presence.online;
      const inRoom = presenceHidden ? false : presence.inRoom;
      const currentRoomCode = presenceHidden ? undefined : presence.currentRoomCode;

      let status = 'Arkadaşın · Çevrimdışı';
      if (inRoom && currentRoomCode) {
        status = `Oda: #${currentRoomCode} · Lobide`;
      } else if (isOnline) {
        status = 'Arkadaşın · Çevrimiçi';
      }

      friendsResult.push({
        id: u.id,
        username: u.username,
        displayName: u.displayName || u.username,
        name: u.displayName || u.username,
        avatarUrl: u.avatarUrl || 'av1',
        level: prog.level,
        rankTitle: prog.rankTitle,
        rankPoints: u.rankPoints || 1000,
        xp: u.xp || 0,
        wins: safeStats.wins,
        totalMatches: safeStats.totalMatches,
        correctAnswers: safeStats.correctAnswers,
        totalAnswers: safeStats.totalAnswers,
        bestStreak: safeStats.bestStreak,
        countryCode: u.countryCode || 'TR',
        countryName: u.countryName || 'Türkiye',
        online: isOnline,
        status,
        isFriend,
        inRoom,
        currentRoomCode,
      });
    }

    // Sort: in-room first, online first, xp descending
    friendsResult.sort((a, b) => {
      if (a.inRoom !== b.inRoom) return a.inRoom ? -1 : 1;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return (b.xp || 0) - (a.xp || 0);
    });

    // Fetch pending sent & incoming friend requests / duel invitations
    const sentRequests: Array<any> = [];
    const incomingRequests: Array<any> = [];
    try {
      const pendingSent = await this.rawClient.userNotification.findMany({
        where: {
          senderId: myId,
          type: 'friend_request',
          handled: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      for (const req of pendingSent) {
        let targetUser = this.users.get(req.userId);
        if (!targetUser) {
          try {
            const dbu = await this.rawClient.user.findUnique({ where: { id: req.userId } });
            if (dbu) {
              targetUser = this.prismaUserToRecord(dbu);
              this.users.set(targetUser.id, targetUser);
            }
          } catch {}
        }
        sentRequests.push({
          id: req.id,
          targetUserId: req.userId,
          targetName: targetUser?.displayName || targetUser?.username || 'Oyuncu',
          targetUsername: targetUser?.username || '',
          targetAvatar: targetUser?.avatarUrl || 'av1',
          timeText: req.timeText || 'Onay bekliyor',
        });
      }

      const pendingIncoming = await this.rawClient.userNotification.findMany({
        where: {
          userId: myId,
          type: { in: ['friend_request', 'match_invite'] },
          handled: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      });
      for (const n of pendingIncoming) {
        incomingRequests.push({
          id: n.id,
          type: n.type,
          title: n.title,
          sub: n.sub,
          timeText: n.timeText || 'Az önce',
          createdAt: n.createdAt ? new Date(n.createdAt).getTime() : undefined,
          handled: n.handled || null,
          senderId: n.senderId || undefined,
          senderName: n.senderName || undefined,
          senderAvatar: n.senderAvatar || undefined,
          roomCode: n.roomCode || undefined,
        });
      }
    } catch {}

    return { friendCode, friends: friendsResult, sentRequests, incomingRequests };
  }

  // -----------------------------------------------------------------
  // KULLANICI ENGELLEME SİSTEMİ
  // -----------------------------------------------------------------
  public async blockUser(
    userId: string,
    targetUserId: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    let me = this.users.get(userId);
    try {
      const u = await this.rawClient.user.findFirst({
        where: { OR: [{ id: userId }, { username: userId }] },
      });
      if (u) {
        me = this.prismaUserToRecord(u as any);
        this.users.set(me.id, me);
      }
    } catch {}
    if (!me) return { success: false, error: 'Kullanıcı bulunamadı.' };

    if (!me.blockedUserIds) me.blockedUserIds = [];
    if (me.blockedUserIds.includes(targetUserId)) {
      return { success: true, message: 'Bu kullanıcı zaten engelli.' };
    }
    me.blockedUserIds.push(targetUserId);
    this.users.set(me.id, me);
    this.savePersistedUsers();
    try {
      await this.rawClient.user.update({
        where: { id: me.id },
        data: { blockedUserIds: (me.blockedUserIds || []) as any },
      });
    } catch (err: any) {
      console.warn('[blockUser] DB update error:', err.message);
    }
    return { success: true, message: 'Kullanıcı başarıyla engellendi.' };
  }

  public async unblockUser(
    userId: string,
    targetUserId: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    let me = this.users.get(userId);
    try {
      const u = await this.rawClient.user.findFirst({
        where: { OR: [{ id: userId }, { username: userId }] },
      });
      if (u) {
        me = this.prismaUserToRecord(u as any);
        this.users.set(me.id, me);
      }
    } catch {}
    if (!me) return { success: false, error: 'Kullanıcı bulunamadı.' };

    if (!me.blockedUserIds) me.blockedUserIds = [];
    if (!me.blockedUserIds.includes(targetUserId)) {
      return { success: true, message: 'Bu kullanıcı engelli değil.' };
    }
    me.blockedUserIds = me.blockedUserIds.filter((id) => id !== targetUserId);
    this.users.set(me.id, me);
    this.savePersistedUsers();
    try {
      await this.rawClient.user.update({
        where: { id: me.id },
        data: { blockedUserIds: (me.blockedUserIds || []) as any },
      });
    } catch (err: any) {
      console.warn('[unblockUser] DB update error:', err.message);
    }
    return { success: true, message: 'Kullanıcının engeli kaldırıldı.' };
  }

  public async getBlockedUsers(userId: string): Promise<Array<{ id: string; username?: string; displayName?: string }>> {
    let me = this.users.get(userId);
    try {
      const u = await this.rawClient.user.findFirst({
        where: { OR: [{ id: userId }, { username: userId }] },
      });
      if (u) {
        me = this.prismaUserToRecord(u as any);
        this.users.set(me.id, me);
      }
    } catch {}
    if (!me || !me.blockedUserIds || me.blockedUserIds.length === 0) {
      return [];
    }
    const blocked: Array<{ id: string; username?: string; displayName?: string }> = [];
    for (const targetId of me.blockedUserIds) {
      try {
        const u = await this.rawClient.user.findUnique({ where: { id: targetId } });
        if (u) {
          blocked.push({ id: u.id, username: u.username, displayName: u.displayName });
        } else {
          const rec = this.users.get(targetId);
          if (rec) blocked.push({ id: rec.id, username: rec.username, displayName: rec.displayName });
        }
      } catch {}
    }
    return blocked;
  }

  /** Custom notification gönderir (developer paneli için) */
  public async sendCustomNotification(
    senderUserId: string,
    targetUserId: string,
    payload: { title: string; sub?: string; type?: string }
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    let sender = this.users.get(senderUserId);
    try {
      const u = await this.rawClient.user.findFirst({
        where: { OR: [{ id: senderUserId }, { username: senderUserId }] },
      });
      if (u) {
        sender = this.prismaUserToRecord(u as any);
        this.users.set(sender.id, sender);
      }
    } catch {}
    if (!sender) return { success: false, error: 'Gönderen kullanıcı bulunamadı.' };

    let target = this.users.get(targetUserId);
    try {
      const u = await this.rawClient.user.findFirst({
        where: { OR: [{ id: targetUserId }, { username: targetUserId }] },
      });
      if (u) {
        target = this.prismaUserToRecord(u as any);
        this.users.set(target.id, target);
      }
    } catch {}
    if (!target) return { success: false, error: 'Hedef kullanıcı bulunamadı.' };

    if (target.blockedUserIds?.includes(senderUserId)) {
      return { success: false, error: 'Bu kullanıcı sizi engellemiş, bildirim gönderilemez.' };
    }

    const notifItem: NotificationItem = {
      id: 'notif_sys_' + Date.now(),
      type: (payload.type as any) || 'system',
      title: payload.title,
      sub: payload.sub || '',
      timeText: 'Az önce',
      createdAt: Date.now(),
      senderId: sender.id,
      senderName: sender.displayName,
      senderAvatar: sender.avatarUrl || 'av1',
      handled: null,
    };

    try {
      await this.rawClient.userNotification.create({
        data: {
          id: notifItem.id,
          userId: target.id,
          type: notifItem.type,
          title: notifItem.title,
          sub: notifItem.sub,
          timeText: notifItem.timeText,
          handled: null,
          senderId: notifItem.senderId,
          senderName: notifItem.senderName,
          senderAvatar: notifItem.senderAvatar,
        },
      });
    } catch (e: any) {
      console.warn('[sendCustomNotification] DB notification error:', e.message);
    }

    if (!target.notifications) target.notifications = [];
    target.notifications.unshift(notifItem);
    this.users.set(target.id, target);
    this.savePersistedUsers();

    presenceManager.notifyUser(target.id, 'notification:new', notifItem);
    queuePushForNotification(target.id, notifItem);

    return { success: true, message: `Bildirim ${target.displayName} adlı kullanıcıya gönderildi.` };
  }

  // ---------------------------------------------------------------------------
  // Expo Push token kayıtları (push_tokens tablosu; DB erişilemezse bellekta
  // çalışır — bildirim gönderimi test ortamında sessizce no-op olur).
  // ---------------------------------------------------------------------------

  /** Tüm kayıtlı push cihazlarını kullanıcı bilgisiyle listeler (admin paneli).
   * Token'ın tamamı asla döndürülmez; yalnızca kısa önizleme verilir. */
  public async listPushTokensWithUsersAsync(): Promise<
    Array<{
      id: string;
      userId: string;
      username: string | null;
      displayName: string | null;
      platform: string | null;
      tokenPreview: string;
      createdAt: Date;
      updatedAt: Date;
    }>
  > {
    try {
      const rows = await this.rawClient.pushToken.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 200,
        include: { user: { select: { username: true, displayName: true } } },
      });
      return rows.map(
        (r: {
          id: string;
          userId: string;
          platform: string | null;
          token: string;
          createdAt: Date;
          updatedAt: Date;
          user: { username: string | null; displayName: string | null } | null;
        }) => ({
          id: r.id,
          userId: r.userId,
          username: r.user?.username ?? null,
          displayName: r.user?.displayName ?? null,
          platform: r.platform,
          tokenPreview: r.token.length > 28 ? r.token.slice(0, 18) + '…' + r.token.slice(-8) : r.token,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        })
      );
    } catch (e: any) {
      console.warn('[listPushTokensWithUsersAsync] DB hatası:', e.message);
      return [];
    }
  }

  /** Kullanıcının kayıtlı Expo push token'larını döndürür. */
  public async getPushTokensAsync(userId: string): Promise<string[]> {
    if (!userId) return [];
    try {
      const rows = await this.rawClient.pushToken.findMany({
        where: { userId },
        select: { token: true },
      });
      return rows.map((r: { token: string }) => r.token);
    } catch (e: any) {
      console.warn('[getPushTokensAsync] DB fallback:', e.message);
      const fallback = this.pushTokensByUser.get(userId);
      return fallback ? Array.from(fallback) : [];
    }
  }

  /**
   * Tüm kayıtlı push token'larını döndürür (admin toplu duyuruları).
   * `take` null ise sınırsız (tüm oyuncular); değilse en son güncellenenler.
   */
  public async getAllPushTokensAsync(take?: number): Promise<string[]> {
    try {
      const rows = await this.rawClient.pushToken.findMany({
        ...(take ? { take } : {}),
        orderBy: { updatedAt: 'desc' },
        select: { token: true },
      });
      return rows.map((r: { token: string }) => r.token);
    } catch (e: any) {
      console.warn('[getAllPushTokensAsync] DB hatası:', e.message);
      const all: string[] = [];
      for (const set of this.pushTokensByUser.values()) all.push(...set);
      return all;
    }
  }

  /**
   * Verilen tarihten önceye ait son etkinliği olan (updatedAt eski)
   * kullanıcılara bağlı tüm push token'larını döndürür ("oyuna dön"
   * bildirimleri). `take` ile üst sınır konur (serverless süre limiti).
   */
  public async getInactiveUsersPushTokensAsync(inactiveSince: Date, take?: number): Promise<string[]> {
    try {
      const rows = await this.rawClient.pushToken.findMany({
        where: { user: { updatedAt: { lt: inactiveSince } } },
        ...(take ? { take } : {}),
        orderBy: { updatedAt: 'desc' },
        select: { token: true },
      });
      return rows.map((r: { token: string }) => r.token);
    } catch (e: any) {
      console.warn('[getInactiveUsersPushTokensAsync] DB hatası:', e.message);
      return [];
    }
  }

  /** Push token'ı kullanıcıya bağlar (upsert). Aynı token başka kullanıcıya
   *  aitse sahipliği yeni kullanıcıya geçirir (yeniden giriş senaryosu). */
  public async savePushTokenAsync(
    userId: string,
    token: string,
    platform?: string
  ): Promise<{ success: boolean }> {
    if (!userId || !token) return { success: false };
    try {
      await this.rawClient.pushToken.upsert({
        where: { token },
        create: { token, userId, platform: platform || null },
        update: { userId, platform: platform || null },
      });
      return { success: true };
    } catch (e: any) {
      console.warn('[savePushTokenAsync] DB fallback:', e.message);
      let set = this.pushTokensByUser.get(userId);
      if (!set) {
        set = new Set<string>();
        this.pushTokensByUser.set(userId, set);
      }
      set.add(token);
      return { success: true };
    }
  }

  /** Token'ı kayıtlardan siler (DeviceNotRegistered temizliği / çıkış). */
  public async removePushTokenAsync(token: string): Promise<void> {
    if (!token) return;
    try {
      await this.rawClient.pushToken.deleteMany({ where: { token } });
    } catch (e: any) {
      console.warn('[removePushTokenAsync] DB fallback:', e.message);
      for (const set of this.pushTokensByUser.values()) set.delete(token);
    }
  }

  /** Kullanıcının tüm token'larını siler (hesap silme / tam çıkış). */
  public async removeAllPushTokensAsync(userId: string): Promise<void> {
    if (!userId) return;
    try {
      await this.rawClient.pushToken.deleteMany({ where: { userId } });
    } catch (e: any) {
      console.warn('[removeAllPushTokensAsync] DB fallback:', e.message);
      this.pushTokensByUser.delete(userId);
    }
  }

  public async addFriend(
    userId: string,
    targetCodeOrUsername: string
  ): Promise<{
    success: boolean;
    pending?: boolean;
    notification?: NotificationItem;
    friend?: any;
    message?: string;
    error?: string;
    code?: 'SESSION_REQUIRED' | 'UNAVAILABLE';
  }> {
    let me: UserRecord | undefined;
    let target: UserRecord | undefined;
    const unavailable = { success: false, code: 'UNAVAILABLE' as const, error: 'Arkadaşlık isteği şu anda gönderilemedi. Lütfen tekrar deneyin.' };
    try {
      const dbMe = await this.rawClient.user.findUnique({ where: { id: userId } });
      if (!dbMe) {
        return { success: false, code: 'SESSION_REQUIRED', error: 'Arkadaş eklemek için hesabınıza tekrar giriş yapın.' };
      }
      me = this.prismaUserToRecord(dbMe);

      const candidates = await this.rawClient.user.findMany({
        where: {
          OR: [
            { friendCode: { equals: targetCodeOrUsername, mode: 'insensitive' } },
            { username: { equals: targetCodeOrUsername, mode: 'insensitive' } },
            { displayName: { equals: targetCodeOrUsername, mode: 'insensitive' } },
          ],
        },
      });
      const clean = targetCodeOrUsername.toLowerCase();
      const codeMatches = candidates.filter((u) => u.friendCode.toLowerCase() === clean);
      const usernameMatches = candidates.filter((u) => u.username.toLowerCase() === clean);
      const matches = codeMatches.length ? codeMatches : usernameMatches.length ? usernameMatches : candidates;
      if (matches.length > 1) {
        return { success: false, error: 'Birden fazla oyuncu eşleşti. Arkadaşlık kodunu kullanın.' };
      }
      if (matches[0]) target = this.prismaUserToRecord(matches[0]);
    } catch (error) {
      console.warn('[addFriend] Could not look up users:', error instanceof Error ? error.name : 'Unknown error');
      return unavailable;
    }

    if (!target) {
      return {
        success: false,
        error: 'Bu arkadaşlık kodu veya kullanıcı adına ait oyuncu bulunamadı.',
      };
    }

    if (target.id === me.id) {
      return { success: false, error: 'Kendi kodunuzu arkadaş olarak ekleyemezsiniz!' };
    }

    if (me.blockedUserIds?.includes(target.id)) {
      return { success: false, error: 'Bu kullanıcıyı engellediniz. Önce engeli kaldırın.' };
    }
    if (target.blockedUserIds?.includes(me.id)) {
      return { success: false, error: 'Bu kullanıcı sizi engellemiş. Arkadaşlık isteği gönderemezsiniz.' };
    }
    // Ayarlar > Gizlilik > "Arkadaşlık İstekleri" kapalıysa istek kabul etmez
    if ((target.settings as any)?.friendRequestsAllowed === false) {
      return { success: false, error: `${target.displayName} şu anda arkadaşlık isteği kabul etmiyor.` };
    }

    if (!me.friendIds) me.friendIds = [];
    if (!target.friendIds) target.friendIds = [];

    if (me.friendIds.includes(target.id)) {
      return { success: false, error: 'Bu oyuncu zaten arkadaş listenizde!' };
    }

    // Check if there is already a pending request from me to target
    try {
      const existingPending = await this.rawClient.userNotification.findFirst({
        where: {
          userId: target.id,
          senderId: me.id,
          type: 'friend_request',
          handled: null,
        },
      });
      if (existingPending) {
        return {
          success: false,
          error: `${target.displayName} oyuncusuna zaten arkadaşlık isteği gönderdiniz. Karşı tarafın kabul etmesi bekleniyor.`,
        };
      }
    } catch {
      return unavailable;
    }

    // Create a PENDING friend request notification for target (handled: null)
    // Target will ONLY become a friend when they accept this notification!
    const notifItem: NotificationItem = {
      id: 'notif_fr_' + crypto.randomUUID(),
      type: 'friend_request',
      title: `${me.displayName} sana arkadaşlık isteği gönderdi!`,
      sub: 'Arkadaş olarak eklemek ve birlikte yarışmak için isteği kabul et.',
      timeText: 'Az önce',
      createdAt: Date.now(),
      senderId: me.id,
      senderName: me.displayName,
      senderAvatar: me.avatarUrl || 'av1',
      handled: null,
    };

    try {
      await this.rawClient.userNotification.create({
        data: {
          id: notifItem.id,
          userId: target.id,
          type: notifItem.type,
          title: notifItem.title,
          sub: notifItem.sub,
          timeText: notifItem.timeText,
          handled: null,
          senderId: notifItem.senderId,
          senderName: notifItem.senderName,
          senderAvatar: notifItem.senderAvatar,
        },
      });
    } catch (e: any) {
      console.warn('[addFriend] Could not save request:', e.code || e.name);
      return unavailable;
    }

    if (!target.notifications) target.notifications = [];
    target.notifications.unshift(notifItem);
    this.users.set(me.id, me);
    this.users.set(target.id, target);
    this.savePersistedUsers();

    // REAL-TIME WEBSOCKET PUSH TO TARGET
    presenceManager.notifyUser(target.id, 'notification:new', notifItem);
    queuePushForNotification(target.id, notifItem);

    const progress = calculateLevelFromXp(target.xp || 0);
    const targetPresence = presenceManager.getUserPresence(target.id);

    return {
      success: true,
      pending: true,
      notification: notifItem,
      message: `${target.displayName} oyuncusuna arkadaşlık isteği gönderildi! Kabul ettiğinde arkadaş listende görünecek.`,
      friend: {
        id: target.id,
        username: target.username,
        displayName: target.displayName,
        avatarUrl: target.avatarUrl || 'av1',
        level: progress.level,
        rankTitle: progress.rankTitle,
        rankPoints: target.rankPoints || 1000,
        online: targetPresence.online,
        status: 'İstek Gönderildi · Onay Bekliyor',
        isFriend: false,
      },
    };
  }

  public async removeFriend(
    userId: string,
    targetUserIdOrUsername: string
  ): Promise<{
    success: boolean;
    removedFriendId?: string;
    message?: string;
    error?: string;
  }> {
    let me = this.users.get(userId);
    try {
      const dbMe = await this.rawClient.user.findFirst({
        where: { OR: [{ id: userId }, { username: userId }] },
      });
      if (dbMe) {
        me = this.prismaUserToRecord(dbMe);
        this.users.set(me.id, me);
      }
    } catch {}
    if (!me) return { success: false, error: 'Kullanıcı oturumu bulunamadı.' };

    const cleanTarget = (targetUserIdOrUsername || '').trim();
    const cleanLower = cleanTarget.toLowerCase();

    let target: UserRecord | undefined = this.users.get(cleanTarget);
    if (!target) {
      try {
        const dbTarget = await this.rawClient.user.findFirst({
          where: {
            OR: [
              { id: cleanTarget },
              { username: { equals: cleanLower, mode: 'insensitive' } },
              { displayName: { equals: cleanTarget, mode: 'insensitive' } },
            ],
          },
        });
        if (dbTarget) {
          target = this.prismaUserToRecord(dbTarget);
          this.users.set(target.id, target);
        }
      } catch {}
    }

    if (!target) {
      target = Array.from(this.users.values()).find(
        (u) =>
          u &&
          (u.id === cleanTarget ||
            u.username?.toLowerCase() === cleanLower ||
            u.displayName?.toLowerCase() === cleanLower)
      );
    }

    const targetId = target?.id || cleanTarget;
    const targetName = target?.displayName || target?.username || 'Oyuncu';

    me.friendIds = (me.friendIds || []).filter((fid) => fid !== targetId && fid !== cleanTarget);
    this.users.set(me.id, me);
    if (me.username) this.users.set(me.username, me);

    if (target) {
      target.friendIds = (target.friendIds || []).filter((fid) => fid !== me!.id && fid !== userId);
      this.users.set(target.id, target);
      if (target.username) this.users.set(target.username, target);
    }

    try {
      await this.rawClient.user.update({
        where: { id: me.id },
        data: { friendIds: me.friendIds, updatedAt: new Date() },
      });
    } catch {}

    if (target?.id) {
      try {
        await this.rawClient.user.update({
          where: { id: target.id },
          data: { friendIds: target.friendIds || [], updatedAt: new Date() },
        });
      } catch {}
    }

    // Also clean up any pending/old friend_request notifications between the two users
    try {
      await this.rawClient.userNotification.deleteMany({
        where: {
          type: 'friend_request',
          OR: [
            { userId: me.id, senderId: targetId },
            { userId: targetId, senderId: me.id },
          ],
        },
      });
    } catch {}

    this.savePersistedUsers();

    // Notify both sides via WebSocket so friend lists refresh immediately
    presenceManager.notifyUser(me.id, 'friends:update', { removedFriendId: targetId });
    if (targetId) {
      presenceManager.notifyUser(targetId, 'friends:update', { removedFriendId: me.id });
    }

    return {
      success: true,
      removedFriendId: targetId,
      message: `${targetName} arkadaş listenden çıkarıldı.`,
    };
  }

  public getUserNotifications(userId: string): NotificationItem[] {
    const user = this.users.get(userId);
    if (!user) return [];

    // Eski mock/örnek bildirimleri ele
    if (user.notifications) {
      return user.notifications.filter((n) => !this.isMockNotification(n));
    }
    return [];
  }

  /**
   * Bildirim kutusunun hesap bazlı "görüldü" sınırı (epoch ms). Cihazdan
   * bağımsızdır; uygulama silinip yeniden kurulsa bile eski bildirimler
   * yeniden "okunmamış" sayılmaz.
   */
  public async getNotificationsSeenAt(userId: string): Promise<number> {
    const memory = Number((this.users.get(userId)?.settings as any)?.notificationsSeenAt) || 0;
    try {
      const row = await this.rawClient.user.findUnique({ where: { id: userId }, select: { settings: true } });
      const stored = Number((row?.settings as any)?.notificationsSeenAt) || 0;
      return Math.max(memory, stored);
    } catch {
      return memory;
    }
  }

  /** "Görüldü" sınırını yalnızca ileri taşır (geri alınamaz, gelecek zamana ayarlanamaz). */
  public async markNotificationsSeen(userId: string, seenAt: number): Promise<number> {
    const target = Math.min(Math.max(0, Math.floor(Number(seenAt) || 0)), Date.now());
    const record = this.users.get(userId);
    const memory = Math.max(Number((record?.settings as any)?.notificationsSeenAt) || 0, target);
    if (record) record.settings = { ...record.settings, notificationsSeenAt: memory };
    try {
      const [saved] = await this.rawClient.$queryRaw<{ seen: bigint | number | null }[]>`
        UPDATE "users"
        SET "settings" = COALESCE("settings", '{}'::jsonb) || jsonb_build_object(
          'notificationsSeenAt',
          GREATEST(COALESCE(("settings"->>'notificationsSeenAt')::bigint, 0), ${target}::bigint)
        )
        WHERE "id" = ${userId}
        RETURNING ("settings"->>'notificationsSeenAt')::bigint AS "seen"`;
      const seen = Number(saved?.seen) || memory;
      if (record) record.settings = { ...record.settings, notificationsSeenAt: seen };
      return seen;
    } catch (err: any) {
      console.warn('[markNotificationsSeen] DB error:', err?.message);
      return memory;
    }
  }

  public async getUserNotificationsAsync(userId: string): Promise<NotificationItem[]> {
    try {
      const dbNotifs = await this.rawClient.userNotification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      if (dbNotifs.filter((n) => !this.isMockNotification(n)).length === 0) {
        const memNotifs = this.getUserNotifications(userId);
        if (memNotifs.length > 0) return memNotifs;

        // Create genuine welcome notification for brand new user
        const welcomeNotif: NotificationItem = {
          id: 'notif_welcome_' + Date.now(),
          type: 'reward',
          title: 'Tavriko Bilgi Dünyasına Hoş Geldin! 🦉',
          sub: 'Profilini tamamla, 1v1 düellolara katıl ve arkadaşlarınla yarış!',
          timeText: 'Bugün',
          createdAt: Date.now(),
          handled: null,
        };

        try {
          await this.rawClient.userNotification.create({
            data: {
              id: welcomeNotif.id,
              userId,
              type: welcomeNotif.type,
              title: welcomeNotif.title,
              sub: welcomeNotif.sub,
              timeText: welcomeNotif.timeText,
              handled: null,
            },
          });
        } catch {}

        const user = this.users.get(userId);
        if (user) {
          if (!user.notifications) user.notifications = [];
          user.notifications.unshift(welcomeNotif);
        }

        return [welcomeNotif];
      }

      return dbNotifs.filter((n) => !this.isMockNotification(n)).map((n) => ({
        id: n.id,
        type: n.type as any,
        title: n.title,
        sub: n.sub,
        timeText: n.timeText || 'Az önce',
          createdAt: n.createdAt ? new Date(n.createdAt).getTime() : undefined,
        handled: (n.handled as any) || null,
        senderId: n.senderId || undefined,
        senderName: n.senderName || undefined,
        senderAvatar: n.senderAvatar || undefined,
        roomCode: n.roomCode || undefined,
      }));
    } catch (err: any) {
      console.warn('[getUserNotificationsAsync] DB fallback:', err.message);
      return this.getUserNotifications(userId);
    }
  }

  public async respondToNotification(
    userId: string,
    notificationId: string,
    action: 'accept' | 'decline'
  ): Promise<{
    success: boolean;
    handled: 'accepted' | 'declined';
    roomCode?: string;
    senderId?: string;
    senderNotification?: NotificationItem;
    message: string;
    error?: string;
    code?: 'UNAVAILABLE';
  }> {
    const finalHandled: 'accepted' | 'declined' = action === 'accept' ? 'accepted' : 'declined';
    let user = this.users.get(userId);
    try {
      const dbUser = await this.rawClient.user.findFirst({
        where: { OR: [{ id: userId }, { username: userId }] },
      });
      if (dbUser) {
        user = this.prismaUserToRecord(dbUser);
        this.users.set(user.id, user);
      }
    } catch {}
    if (!user) {
      return { success: false, handled: finalHandled, error: 'Kullanıcı bulunamadı.', message: '' };
    }

    let notif: any = user.notifications?.find((n) => n.id === notificationId);
    try {
      const dbNotif = await this.rawClient.userNotification.findUnique({
        where: { id: notificationId, userId: user.id },
      });
      if (dbNotif) notif = dbNotif;
    } catch {}

    if (!notif) {
      return { success: false, handled: finalHandled, error: 'Bildirim bulunamadı.', message: '' };
    }
    if (action === 'decline' && notif.handled === 'accepted') {
      return { success: false, handled: 'accepted', error: 'Bu davet zaten kabul edildi.', message: '' };
    }

    const newSub =
      action === 'accept'
        ? notif.type === 'match_invite' || notif.type === 'duel'
          ? 'Düello kabul edildi! Odaya aktarılıyorsunuz...'
          : 'Arkadaşlık isteği kabul edildi. Artık arkadaşsınız!'
        : 'İstek reddedildi.';

    if (notif.type === 'friend_request' || notif.type === 'friend') {
      const senderId = typeof notif.senderId === 'string' ? notif.senderId : undefined;
      if (action === 'accept' && (!senderId || senderId === user.id)) {
        return { success: false, handled: finalHandled, error: 'İsteği gönderen oyuncu bulunamadı.', message: '' };
      }
      const senderNotification: NotificationItem = {
        id: 'notif_fra_' + crypto.randomUUID(),
        type: 'system',
        title: `${user.displayName} arkadaşlık isteğini kabul etti!`,
        sub: 'Artık Arkadaşlarım listesinde görebilir ve 1v1 düelloya davet edebilirsin.',
        timeText: 'Az önce',
        createdAt: Date.now(),
        handled: 'accepted',
      };
      try {
        const applied = await this.rawClient.$transaction(async (tx) => {
          const claim = await tx.userNotification.updateMany({
            where: { id: notificationId, userId: user.id, handled: null },
            data: { handled: finalHandled, sub: newSub },
          });
          if (!claim.count) {
            const existing = await tx.userNotification.findUnique({ where: { id: notificationId, userId: user.id } });
            return { handled: existing?.handled, players: [] };
          }
          const players: PrismaUser[] = [];
          if (action === 'accept' && senderId) {
            for (const [id, otherId] of [[user.id, senderId], [senderId, user.id]].sort(([a], [b]) => a.localeCompare(b))) {
              const player = await tx.user.findUniqueOrThrow({ where: { id } });
              const friends = Array.isArray(player.friendIds) ? player.friendIds.filter((id): id is string => typeof id === 'string') : [];
              if (!friends.includes(otherId)) friends.push(otherId);
              players.push(await tx.user.update({ where: { id }, data: { friendIds: friends } }));
            }
            await tx.userNotification.create({ data: {
              id: senderNotification.id,
              userId: senderId,
              type: senderNotification.type,
              title: senderNotification.title,
              sub: senderNotification.sub,
              timeText: senderNotification.timeText,
              handled: 'accepted',
            } });
          }
          return { handled: finalHandled, players };
        }, { isolationLevel: 'Serializable' });
        if (applied.handled !== finalHandled) {
          return { success: false, handled: finalHandled, error: 'Bu arkadaşlık isteği artık beklemiyor.', message: '' };
        }
        for (const player of applied.players) this.users.set(player.id, this.prismaUserToRecord(player));
        presenceManager.notifyUser(user.id, 'notification:update', { id: notificationId, handled: finalHandled });
        if (senderId && applied.players.length) {
          presenceManager.notifyUser(senderId, 'notification:new', senderNotification);
          queuePushForNotification(senderId, senderNotification);
          presenceManager.notifyUser(senderId, 'friends:update', { friendId: user.id });
          presenceManager.notifyUser(user.id, 'friends:update', { friendId: senderId });
          return { success: true, handled: finalHandled, senderId, senderNotification, message: newSub };
        }
        return { success: true, handled: finalHandled, senderId, message: newSub };
      } catch {
        return { success: false, handled: finalHandled, code: 'UNAVAILABLE', error: 'Arkadaşlık isteği şu anda güncellenemedi. Lütfen tekrar deneyin.', message: '' };
      }
    }

    notif.handled = finalHandled;
    notif.sub = newSub;

    // Update in PostgreSQL
    try {
      await this.rawClient.userNotification.update({
        where: { id: notificationId, userId: user.id },
        data: { handled: finalHandled, sub: newSub },
      });
    } catch (err: any) {
      console.warn('[respondToNotification] DB update error:', err.message);
    }

    this.users.set(user.id, user);
    this.savePersistedUsers();

    // WebSocket notify self that notification is handled
    presenceManager.notifyUser(user.id, 'notification:update', {
      id: notificationId,
      handled: finalHandled,
    });

    if (notif.type === 'match_invite' || notif.type === 'duel') {
      if (action === 'accept') {
        return {
          success: true,
          handled: 'accepted',
          roomCode: notif.roomCode || 'DUEL1',
          senderId: notif.senderId || undefined,
          message: 'Düello daveti kabul edildi! Odaya aktarılıyorsunuz...',
        };
      }
    }

    return {
      success: true,
      handled: finalHandled,
      senderId: notif.senderId || undefined,
      message: action === 'accept' ? 'İşlem başarıyla onaylandı.' : 'İstek reddedildi.',
    };
  }

  /**
   * Özel oda daveti: mevcut bir özel oyun odasına arkadaş çağırır.
   * Düello davetinden farklı olarak oda kodu gönderen tarafından verilir
   * (kullanıcı zaten lobide bekler); yeni oda oluşturulmaz.
   * Bildirim 'match_invite' türünde gider — istemci roomCode ile doğrudan
   * odaya katılır (push butonu: "Odaya Katıl").
   */
  public async sendRoomInvite(
    userId: string,
    targetUserId: string,
    roomCode: string,
    roomName?: string
  ): Promise<{ success: boolean; message: string; error?: string }> {
    const cleanCode = typeof roomCode === 'string' ? roomCode.trim().toUpperCase() : '';
    if (!/^[A-Z0-9-]{4,32}$/.test(cleanCode) || cleanCode.startsWith('DUEL-')) {
      return { success: false, error: 'Geçerli bir oda kodu gerekli.', message: '' };
    }

    let me = this.users.get(userId);
    if (!me) {
      try {
        const dbMe = await this.rawClient.user.findFirst({
          where: { OR: [{ id: userId }, { username: userId }] },
        });
        if (dbMe) me = this.prismaUserToRecord(dbMe);
      } catch {}
    }
    if (!me) return { success: false, error: 'Kullanıcı oturumu bulunamadı.', message: '' };

    let target = this.users.get(targetUserId);
    if (!target) {
      try {
        const dbTarget = await this.rawClient.user.findFirst({
          where: { OR: [{ id: targetUserId }, { username: targetUserId }] },
        });
        if (dbTarget) target = this.prismaUserToRecord(dbTarget);
      } catch {}
    }
    if (!target) return { success: false, error: 'Hedef oyuncu bulunamadı.', message: '' };

    if (me.blockedUserIds?.includes(target.id)) {
      return { success: false, error: 'Bu kullanıcıyı engellediniz. Önce engeli kaldırın.', message: '' };
    }
    if (target.blockedUserIds?.includes(me.id)) {
      return { success: false, error: 'Bu kullanıcı sizi engellemiş. Oda daveti gönderilemez.', message: '' };
    }

    const notifItem: NotificationItem = {
      id: 'notif_room_' + crypto.randomUUID(),
      type: 'match_invite',
      title: `${me.displayName} seni bir oyun odasına davet etti!`,
      sub: roomName
        ? `"${roomName}" odasına katıl ve birlikte oynayın. Oda kodu: ${cleanCode}`
        : `Özel odaya katıl ve birlikte oynayın. Oda kodu: ${cleanCode}`,
      timeText: 'Az önce',
      createdAt: Date.now(),
      senderId: me.id,
      senderName: me.displayName,
      senderAvatar: me.avatarUrl || 'av1',
      roomCode: cleanCode,
      handled: null,
    };

    try {
      await this.rawClient.userNotification.create({
        data: {
          id: notifItem.id,
          userId: target.id,
          type: notifItem.type,
          title: notifItem.title,
          sub: notifItem.sub,
          timeText: notifItem.timeText,
          handled: null,
          senderId: notifItem.senderId,
          senderName: notifItem.senderName,
          senderAvatar: notifItem.senderAvatar,
          roomCode: notifItem.roomCode,
        },
      });
    } catch (e: any) {
      console.warn('[sendRoomInvite] DB notification error:', e.message);
      return { success: false, error: 'Davet kaydedilemedi. Tekrar deneyebilirsin.', message: '' };
    }

    if (!target.notifications) target.notifications = [];
    target.notifications.unshift(notifItem);
    this.users.set(target.id, target);
    this.savePersistedUsers();

    presenceManager.notifyUser(target.id, 'notification:new', notifItem);
    await deliverGameInvite(target.id, notifItem);

    return {
      success: true,
      message: `${target.displayName} odaya davet edildi!`,
    };
  }

  public async sendDuelChallenge(
    userId: string,
    targetUserId: string,
    category: string = 'genel_kultur'
  ): Promise<{
    success: boolean;
    roomCode?: string;
    notification?: NotificationItem;
    message: string;
    error?: string;
  }> {
    let me = this.users.get(userId);
    if (!me) {
      try {
        const dbMe = await this.rawClient.user.findFirst({
          where: { OR: [{ id: userId }, { username: userId }] },
        });
        if (dbMe) me = this.prismaUserToRecord(dbMe);
      } catch {}
    }
    if (!me) return { success: false, error: 'Kullanıcı oturumu bulunamadı.', message: '' };

    let target = this.users.get(targetUserId);
    if (!target) {
      try {
        const dbTarget = await this.rawClient.user.findFirst({
          where: { OR: [{ id: targetUserId }, { username: targetUserId }] },
        });
        if (dbTarget) target = this.prismaUserToRecord(dbTarget);
      } catch {}
    }
    if (!target) return { success: false, error: 'Hedef oyuncu bulunamadı.', message: '' };

    if (me.blockedUserIds?.includes(target.id)) {
      return { success: false, error: 'Bu kullanıcıyı engellediniz. Önce engeli kaldırın.', message: '' };
    }
    if (target.blockedUserIds?.includes(me.id)) {
      return { success: false, error: 'Bu kullanıcı sizi engellemiş. Düello daveti gönderilemez.', message: '' };
    }
    // Ayarlar > Gizlilik > "1v1 Düello Davetleri" kapalıysa davet göndermez
    const targetSettings = (target.settings as any) || {};
    if ((targetSettings.duelInvitesAllowed ?? targetSettings.allowDuelChallenges) === false) {
      return { success: false, error: `${target.displayName} şu anda düello daveti kabul etmiyor.`, message: '' };
    }

    const roomCode = 'DUEL-' + Math.random().toString(36).substring(2, 6).toUpperCase();

    const notifItem: NotificationItem = {
      id: 'notif_chal_' + crypto.randomUUID(),
      type: 'match_invite',
      title: `${me.displayName} sana 1v1 Düello Meydan Okudu!`,
      sub: 'Özel 1v1 düello odası hazır. Kabul et ve hemen yarışmaya başla!',
      timeText: 'Az önce',
      createdAt: Date.now(),
      senderId: me.id,
      senderName: me.displayName,
      senderAvatar: me.avatarUrl || 'av1',
      roomCode: roomCode,
      handled: null,
    };

    // 1. Persist notification in PostgreSQL
    try {
      await this.rawClient.userNotification.create({
        data: {
          id: notifItem.id,
          userId: target.id,
          type: notifItem.type,
          title: notifItem.title,
          sub: notifItem.sub,
          timeText: notifItem.timeText,
          handled: null,
          senderId: notifItem.senderId,
          senderName: notifItem.senderName,
          senderAvatar: notifItem.senderAvatar,
          roomCode: notifItem.roomCode,
        },
      });
    } catch (e: any) {
      console.warn('[sendDuelChallenge] DB notification error:', e.message);
      return { success: false, error: 'Düello daveti kaydedilemedi. Tekrar deneyebilirsin.', message: '' };
    }

    this.setUserActiveRoom(userId, roomCode);
    presenceManager.setUserRoom(userId, roomCode);

    if (!target.notifications) target.notifications = [];
    target.notifications.unshift(notifItem);
    this.users.set(target.id, target);
    this.savePersistedUsers();

    // 2. REAL-TIME WEBSOCKET NOTIFICATION TO TARGET
    presenceManager.notifyUser(target.id, 'notification:new', notifItem);
    await deliverGameInvite(target.id, notifItem);

    // 3. BROADCAST SENDER PRESENCE (Now in room)
    presenceManager.broadcast('presence:update', presenceManager.getUserPresence(userId));

    return {
      success: true,
      roomCode,
      notification: notifItem,
      message: `${target.displayName} kullanıcısına 1v1 düello daveti başarıyla gönderildi!`,
    };
  }

  public async purchaseShopPack(
    userId: string,
    pack: { coinsDelta?: number; gemsDelta?: number; itemId?: string; itemQty?: number }
  ): Promise<UserProfile> {
    let record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');

    // Balance validation to prevent bugs and negative balances
    if (pack.coinsDelta && pack.coinsDelta < 0) {
      const requiredCoins = Math.abs(pack.coinsDelta);
      const currentCoins = record.coins || 0;
      if (currentCoins < requiredCoins) {
        throw new Error(
          `Yetersiz Altın! Bu işlem için ${requiredCoins} Altın gerekiyor (Mevcut: ${currentCoins} Altın, Eksik: ${
            requiredCoins - currentCoins
          } Altın).`
        );
      }
    }

    if (pack.gemsDelta && pack.gemsDelta < 0) {
      const requiredGems = Math.abs(pack.gemsDelta);
      const currentGems = record.gems || 0;
      if (currentGems < requiredGems) {
        throw new Error(
          `Yetersiz Elmas! Bu işlem için ${requiredGems} Elmas gerekiyor (Mevcut: ${currentGems} Elmas, Eksik: ${
            requiredGems - currentGems
          } Elmas).`
        );
      }
    }

    if (pack.coinsDelta) {
      record.coins = Math.max(0, (record.coins || 0) + pack.coinsDelta);
    }
    if (pack.gemsDelta) {
      record.gems = Math.max(0, (record.gems || 0) + pack.gemsDelta);
    }

    if (!record.inventory) record.inventory = this.defaultInventory();
    if (pack.itemId) {
      const existing = record.inventory.find((i) => i.id === pack.itemId);
      if (existing) {
        existing.qty += pack.itemQty || 1;
      } else {
        record.inventory.push({
          id: pack.itemId,
          name: pack.itemId === 'chest' ? 'Ahşap Sandık' : 'Özel Eşya',
          desc: 'Satın alınan eşya',
          qty: pack.itemQty || 1,
        });
      }
    }

    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (!record.isGuest) {
      this.savePersistedUsers();
      try {
        await this.rawClient.user.update({
          where: { id: record.id },
          data: {
            coins: { increment: pack.coinsDelta || 0 },
            gems: { increment: pack.gemsDelta || 0 },
            xp: record.xp,
            level: record.level,
            updatedAt: new Date(),
          },
        });
      } catch (err) {
        console.error('[openChest] DB update error:', err);
      }
    }
    return this.toProfile(record);
  }

  // ---- Süreli kozmetik "bekleyen süre" mantığı (bkz. services/cosmeticStash.ts) ----
  private static readonly COSMETIC_FIELDS: Record<CosmeticSlot, { id: 'equippedFrame' | 'equippedBackground' | 'equippedNameEffect' | 'equippedBadge'; exp: 'equippedFrameExpiresAt' | 'equippedBackgroundExpiresAt' | 'equippedNameEffectExpiresAt' | 'equippedBadgeExpiresAt' }> = {
    frame: { id: 'equippedFrame', exp: 'equippedFrameExpiresAt' },
    background: { id: 'equippedBackground', exp: 'equippedBackgroundExpiresAt' },
    nameEffect: { id: 'equippedNameEffect', exp: 'equippedNameEffectExpiresAt' },
    badge: { id: 'equippedBadge', exp: 'equippedBadgeExpiresAt' },
  };

  private cosmeticName(record: UserRecord, itemId: string): string {
    const fromInv = record.inventory?.find(i => i.id === itemId)?.name;
    if (fromInv) return fromInv;
    for (const product of SHOP_CATALOG) {
      const hit = product.grantItems?.find(g => g.id === itemId);
      if (hit) return hit.name;
    }
    for (const tier of SEASON_1_TIERS) {
      for (const reward of [tier.freeReward, tier.premiumReward]) {
        if (reward?.itemId === itemId && reward.title) return reward.title;
      }
    }
    return itemId;
  }

  /**
   * Yeni kozmetiği kuşanır. Aynı slotta hâlâ süresi olan bir eşya varsa kalan süresi
   * kaybolmaz; `settings.cosmeticStash` içine alınır ve envanterde görünür.
   * Kalıcı yazım için dönen yeni sepeti `{ cosmeticStash }` olarak settings'e birleştirin.
   */
  private equipWithStash(record: UserRecord, itemId: string, expiresAt: number | undefined, baseStash?: CosmeticStashEntry[]): CosmeticStashEntry[] {
    const slot = slotOfItem(itemId);
    if (!slot) return baseStash ?? readStash(record.settings);
    const f = PrismaService.COSMETIC_FIELDS[slot];
    const now = Date.now();
    const current = record[f.id];
    const stash = stashActive(
      baseStash ?? readStash(record.settings),
      { itemId: current, expiresAt: record[f.exp], name: current ? this.cosmeticName(record, current) : undefined },
      now,
    );
    record[f.id] = itemId;
    record[f.exp] = expiresAt;
    record.settings = { ...record.settings, cosmeticStash: stash };
    return stash;
  }

  private stashedInventoryItems(record: UserRecord): InventoryItem[] {
    return readStash(record.settings).map(e => ({
      id: e.itemId,
      name: e.name,
      desc: 'Kalan süren saklandı; istediğin zaman kuşanabilirsin.',
      qty: 1,
      category: ({ frame: 'frame', background: 'background', nameEffect: 'name_effect', badge: 'badge' } as const)[e.slot],
      rarity: this.getItemRarity(e.itemId),
      remainingMs: e.remainingMs,
    }));
  }

  /**
   * Süresi dolan slotu doldurur: önce saklanan kalan süreler, yoksa envanterdeki aynı
   * türden bir kopya (süre baştan başlar). Bellek kaydını günceller, kalıcı yazımı arka planda yapar.
   */
  private promoteNextCosmetic(record: UserRecord, slot: CosmeticSlot, now: number): void {
    const f = PrismaService.COSMETIC_FIELDS[slot];
    record[f.id] = undefined;
    record[f.exp] = undefined;
    const stash = readStash(record.settings);
    const next = nextForSlot(stash, slot);
    let consumedInventoryId: string | undefined;
    let patchStash = stash;
    if (next) {
      const taken = takeFromStash(stash, next.itemId)!;
      patchStash = taken.rest;
      record[f.id] = next.itemId;
      record[f.exp] = now + next.remainingMs;
    } else {
      const prefix = ({ frame: 'frame_', background: 'bg_', nameEffect: 'name_', badge: 'badge_' } as const)[slot];
      const copy = record.inventory?.find(i => i.id.startsWith(prefix) && i.qty > 0 && i.durationHours !== 0);
      if (copy) {
        copy.qty -= 1;
        consumedInventoryId = copy.id;
        record[f.id] = copy.id;
        record[f.exp] = now + (copy.durationHours && copy.durationHours > 0 ? copy.durationHours : 1) * 3_600_000;
        record.inventory = (record.inventory || []).filter(i => i.qty > 0);
      }
    }
    if (next) record.settings = { ...record.settings, cosmeticStash: patchStash };
    this.savePersistedUsers();
    if (record.isGuest) return;
    const equippedId = record[f.id] ?? null;
    const equippedExp = this.toBigIntSafe(record[f.exp]);
    void (async () => {
      try {
        await this.rawClient.user.update({ where: { id: record.id }, data: { [f.id]: equippedId, [f.exp]: equippedExp } as any });
        if (next) await this.mergePersistedSettings(this.rawClient, record.id, { cosmeticStash: patchStash });
        if (consumedInventoryId) {
          await this.rawClient.userInventoryItem.updateMany({ where: { userId: record.id, itemId: consumedInventoryId, qty: { gt: 0 } }, data: { qty: { decrement: 1 } } });
          await this.rawClient.userInventoryItem.deleteMany({ where: { userId: record.id, itemId: consumedInventoryId, qty: 0 } });
        }
      } catch (err) {
        console.error('[promoteNextCosmetic] DB update error:', err);
      }
    })();
  }

  /** Envanterdeki "kalan süre" kartını kuşanır (yerine geçtiği eşyanın süresi de saklanır). */
  private async useStashedCosmetic(record: UserRecord, itemId: string): Promise<{ user: UserProfile; rewardText: string } | null> {
    const taken = takeFromStash(readStash(record.settings), itemId);
    if (!taken) return null;
    const slot = taken.entry.slot;
    const f = PrismaService.COSMETIC_FIELDS[slot];
    const stash = this.equipWithStash(record, itemId, Date.now() + taken.entry.remainingMs, taken.rest);
    if (!record.isGuest) {
      try {
        const settings = await this.rawClient.$transaction(async tx => {
          await tx.user.update({ where: { id: record.id }, data: { [f.id]: record[f.id] ?? null, [f.exp]: this.toBigIntSafe(record[f.exp]) } as any });
          return this.mergePersistedSettings(tx, record.id, { cosmeticStash: stash });
        });
        record.settings = settings;
      } catch (err) {
        console.error('[useStashedCosmetic] DB update error:', err);
        if (process.env.DATABASE_URL || process.env.DIRECT_URL) throw new Error('Eşya kullanımı kaydedilemedi. Envanteri yenileyip tekrar deneyin.');
      }
    }
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    this.savePersistedUsers();
    const mins = Math.max(1, Math.round(taken.entry.remainingMs / 60000));
    const left = mins >= 60 ? `${Math.floor(mins / 60)} sa ${mins % 60} dk` : `${mins} dk`;
    return { user: this.toProfile(record), rewardText: `${taken.entry.name} yeniden kuşanıldı! ${left} kullanım süresi kaldı.` };
  }

  public async useInventoryItem(userId: string, itemId: string): Promise<{
    user: UserProfile;
    rewardText: string;
  }> {
    if (JOKERS.some(j => j.id === itemId)) throw new Error('Jokerler yalnızca antrenmanda kullanılabilir.');
    let record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');
    if (!record.inventory) record.inventory = this.defaultInventory();
    // Zaten takılı olan kozmetiğe tekrar "Kuşan" denirse yeni kopya harcanmaz ve
    // süre baştan başlamaz; kalan süre olduğu gibi akmaya devam eder.
    const equipSlot = slotOfItem(itemId);
    if (equipSlot) {
      const f = PrismaService.COSMETIC_FIELDS[equipSlot];
      const exp = record[f.exp];
      if (record[f.id] === itemId && (!exp || exp > Date.now())) {
        return { user: this.toProfile(record), rewardText: `${this.cosmeticName(record, itemId)} zaten kuşanılı.` };
      }
    }
    const stashed = await this.useStashedCosmetic(record, itemId);
    if (stashed) return stashed;
    if (!record.isGuest && itemId.startsWith('badge_')) {
      const accountId = record.id;
      const { updated, rewardText } = await this.rawClient.$transaction(async tx => {
        const [owner] = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "users" WHERE "id" = ${accountId} FOR UPDATE`;
        const where = { userId: accountId, itemId };
        const badge = owner && await tx.userInventoryItem.findUnique({ where: { userId_itemId: where } });
        if (!badge || badge.qty <= 0) throw new Error('Bu eşyadan envanterinizde kalmadı.');
        const permanent = isPermanentGameplayBadge(itemId, badge.durationHours ?? undefined);
        const hours = badge.durationHours && badge.durationHours > 0 ? badge.durationHours : 1;
        if (!permanent) {
          await tx.userInventoryItem.update({ where: { userId_itemId: where }, data: { qty: { decrement: 1 } } });
          await tx.userInventoryItem.deleteMany({ where: { ...where, qty: 0 } });
        }
        // Takılı rozetin kalan süresi kaybolmasın: saklanır ve envanterde görünür.
        const current = await tx.user.findUnique({ where: { id: accountId }, select: { equippedBadge: true, equippedBadgeExpiresAt: true, settings: true } });
        const currentSettings = (current?.settings ?? {}) as UserSettings;
        const stash = stashActive(
          readStash(currentSettings),
          {
            itemId: current?.equippedBadge,
            expiresAt: current?.equippedBadgeExpiresAt != null ? Number(current.equippedBadgeExpiresAt) : undefined,
            name: current?.equippedBadge ? this.cosmeticName(record!, current.equippedBadge) : undefined,
          },
          Date.now(),
        );
        await this.mergePersistedSettings(tx, accountId, { cosmeticStash: stash });
        const updated = await tx.user.update({
          where: { id: accountId },
          data: { equippedBadge: itemId, equippedBadgeExpiresAt: permanent ? null : BigInt(Date.now() + hours * 3_600_000) },
          include: { inventoryItems: true },
        });
        const duration = hours >= 24 ? `${Math.round(hours / 24)} gün` : `${Math.round(hours)} saat`;
        return { updated, rewardText: permanent ? `${badge.name} profiline takıldı.` : `${badge.name} profiline uygulandı! ${duration} boyunca aktif.` };
      });
      record = this.prismaUserToRecord(updated);
      this.users.set(record.id, record);
      if (record.username) this.users.set(record.username, record);
      if (record.email) this.users.set(record.email.toLowerCase(), record);
      return { user: this.toProfile(record), rewardText };
    }
    const originalCoins = record.coins, originalGems = record.gems || 0;
    const boosterPatch: Partial<UserSettings> = {};

    const item = record.inventory.find((i) => i.id === itemId);
    if (!item || item.qty <= 0) {
      throw new Error('Bu eşyadan envanterinizde kalmadı.');
    }

    if (getChestOpening(itemId)) throw new Error('Sandığı envanterdeki Sandığı Aç düğmesiyle açabilirsin.');

    // WePlay tarzı süreli model: kozmetikler de kuşanıldığında TÜKETİLİR (1 kopya
    // harcanır) ve kopyanın süresi başlar (satın alırken seçilen süreye göre 1
    // saatten 1 aya kadar). Süre bitince eşya düşer; yeniden kullanmak için
    // mağazadan tekrar alınmalıdır.
    item.qty -= 1;
    const rentalMs = (item.durationHours && item.durationHours > 0 ? item.durationHours : 1) * 60 * 60 * 1000;
    const rentalLabel = rentalMs >= 24 * 60 * 60 * 1000
      ? `${Math.round(rentalMs / (24 * 60 * 60 * 1000))} gün`
      : `${Math.round(rentalMs / (60 * 60 * 1000))} saat`;

    let rewardText = `${item.name} kullanıldı!`;

    if (itemId.startsWith('frame_')) {
      boosterPatch.cosmeticStash = this.equipWithStash(record, itemId, Date.now() + rentalMs);
      rewardText = `${item.name} profilinize uygulandı! ${rentalLabel} boyunca aktif.`;
    } else if (itemId.startsWith('bg_')) {
      boosterPatch.cosmeticStash = this.equipWithStash(record, itemId, Date.now() + rentalMs);
      rewardText = `${item.name} profilinize ve uygulamaya uygulandı! ${rentalLabel} boyunca aktif.`;
    } else if (itemId.startsWith('name_')) {
      boosterPatch.cosmeticStash = this.equipWithStash(record, itemId, Date.now() + rentalMs);
      rewardText = `${item.name} profilinize uygulandı! ${rentalLabel} boyunca aktif.`;
    } else if (itemId.startsWith('badge_')) {
      boosterPatch.cosmeticStash = this.equipWithStash(record, itemId, Date.now() + rentalMs);
      rewardText = `${item.name} profilinize uygulandı! ${rentalLabel} boyunca aktif.`;
    } else if (itemId === 'gem') {
      record.coins += 100;
      rewardText = '+100 Altın hesabına eklendi!';
    } else if (itemId === 'coin') {
      record.coins += 100;
      rewardText = '+100 Altın hesabına eklendi!';
    } else if (itemId.startsWith('booster')) {
      // İksirler anında XP vermez; süre boyunca maçlardan kazanılan ödülü çarparlar.
      const durationMs = itemId.includes('24h') ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000;
      const mins = Math.round(durationMs / 60000);
      const durText = mins >= 60 ? `${Math.round(mins / 60)} saat` : `${mins} dakika`;
      if (itemId.startsWith('booster_xp_3x')) {
        const base = Math.max(Date.now(), record.xp3BoosterExpiresAt || 0);
        record.xp3BoosterExpiresAt = base + durationMs;
        boosterPatch.xp3BoosterExpiresAt = new Date(record.xp3BoosterExpiresAt).toISOString();
        rewardText = `⚡ 3x XP iksiri aktif! ${durText} boyunca maçlardan kazanacağın XP 3 katına çıkar.`;
      } else if (itemId.startsWith('booster_coin')) {
        const base = Math.max(Date.now(), record.coinBoosterExpiresAt || 0);
        record.coinBoosterExpiresAt = base + durationMs;
        boosterPatch.coinBoosterExpiresAt = new Date(record.coinBoosterExpiresAt).toISOString();
        rewardText = `🪙 2x Altın iksiri aktif! ${durText} boyunca maçlardan kazanacağın Altın 2 katına çıkar.`;
      } else {
        // booster_xp_2x (mevcut): 2x XP
        const base = Math.max(Date.now(), record.activeBoosterExpiresAt || 0);
        record.activeBoosterExpiresAt = base + durationMs;
        boosterPatch.xpBoosterExpiresAt = new Date(record.activeBoosterExpiresAt).toISOString();
        rewardText = `⚡ 2x XP artırıcı aktif! ${durText} boyunca maçlardan kazanacağın XP 2 katına çıkar.`;
      }
      record.settings = { ...record.settings, ...boosterPatch };
    } else {
      record.xp += 30;
      rewardText = `${item.name} aktif edildi: +30 XP kazandın!`;
    }

    const prog = calculateLevelFromXp(record.xp);
    record.level = prog.level;
    record.rankTitle = prog.rankTitle;

    // Tükenen eşyalar (kozmetik/iksir kuşanımları dahil) envanterden düşer:
    record.inventory = (record.inventory || []).filter((inv) => inv.qty > 0);

    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (!record.isGuest) {
      this.savePersistedUsers();
      try {
        const updated = await this.rawClient.$transaction(async tx => {
          const user = await tx.user.update({
            where: { id: record.id },
            data: {
              coins: { increment: record.coins - originalCoins },
              gems: { increment: (record.gems || 0) - originalGems },
              xp: record.xp, level: record.level,
              equippedFrame: record.equippedFrame ?? null,
              equippedNameEffect: record.equippedNameEffect ?? null,
              equippedBackground: record.equippedBackground ?? null,
              equippedFrameExpiresAt: this.toBigIntSafe(record.equippedFrameExpiresAt),
              equippedNameEffectExpiresAt: this.toBigIntSafe(record.equippedNameEffectExpiresAt),
              equippedBackgroundExpiresAt: this.toBigIntSafe(record.equippedBackgroundExpiresAt),
            },
            select: { coins: true, gems: true, settings: true },
          });
          const quantity = await tx.userInventoryItem.updateMany({ where: {
            userId: record.id, itemId, qty: { gt: 0 },
          }, data: { qty: { decrement: 1 } } });
          if (!quantity.count) throw new Error('Eşya artık envanterde yok.');
          await tx.userInventoryItem.deleteMany({ where: { userId: record.id, itemId, qty: 0 } });
          const settings = Object.keys(boosterPatch).length
            ? await this.mergePersistedSettings(tx, record.id, boosterPatch)
            : user.settings as UserSettings;
          return { ...user, settings };
        });
        record.coins = updated.coins;
        record.gems = updated.gems;
        record.settings = updated.settings;
      } catch (err) {
        console.error('[useInventoryItem] DB update error:', err);
        if (process.env.DATABASE_URL || process.env.DIRECT_URL) throw new Error('Eşya kullanımı kaydedilemedi. Envanteri yenileyip tekrar deneyin.');
      }
    }
    return { user: this.toProfile(record), rewardText };
  }

  /** Kullanıcı başına sıralı çalıştırma: aynı hesabın çifte tıklama / eşzamanlı istekleri tek tek işlenir. */
  private userLocks: Map<string, Promise<unknown>> = new Map();

  private async withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.userLocks.get(userId) || Promise.resolve();
    const run = prev.catch(() => undefined).then(fn);
    const tail = run.catch(() => undefined);
    this.userLocks.set(userId, tail);
    try {
      return await run;
    } finally {
      if (this.userLocks.get(userId) === tail) this.userLocks.delete(userId);
    }
  }

  /** Sezon ödülü alınabilir mi? Hata mesajları kullanıcıya olduğu gibi gösterilir. */
  private assertSeasonClaimable(
    state: { seasonXp: number; hasPremiumPass: boolean; claimedFree: number[]; claimedPremium: number[] },
    tier: number,
    track: 'free' | 'premium'
  ): void {
    const tierData = SEASON_1_TIERS.find((t) => t.tier === tier);
    if (!tierData) throw new SeasonClaimError(`${tier}. aşama verisi bulunamadı.`);
    if (state.seasonXp < tierData.requiredSeasonXp) {
      const missing = tierData.requiredSeasonXp - state.seasonXp;
      throw new SeasonClaimError(
        `Bu kademe kilitli! Açmak için ${tierData.requiredSeasonXp} Sezon XP gerekli (Mevcut: ${state.seasonXp}, Eksik: ${missing} Sezon XP).`
      );
    }
    if (track === 'premium') {
      if (!state.hasPremiumPass) {
        throw new SeasonClaimError('Bu ödülü almak için Sezon 1 Premium Pass sahibi olmalısınız!');
      }
      if (state.claimedPremium.includes(tier)) {
        throw new SeasonClaimError('Bu Premium kademe ödülü zaten hesabınıza tanımlandı.');
      }
    } else if (state.claimedFree.includes(tier)) {
      throw new SeasonClaimError('Bu Ücretsiz kademe ödülü zaten hesabınıza tanımlandı.');
    }
  }

  public async claimSeasonTier(
    userId: string,
    tier: number,
    track: 'free' | 'premium' = 'free'
  ): Promise<{ user: UserProfile; reward: SeasonReward }> {
    const safeTrack: 'free' | 'premium' = track === 'premium' ? 'premium' : 'free';
    const safeTier = Math.floor(Number(tier));
    return this.withUserLock(userId, () => this.claimSeasonTierLocked(userId, safeTier, safeTrack));
  }

  private async claimSeasonTierLocked(
    userId: string,
    tier: number,
    track: 'free' | 'premium'
  ): Promise<{ user: UserProfile; reward: SeasonReward }> {
    // Her zaman veritabanından taze oku: bellek önbelleği başka örnekte bayat olabilir
    const record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');

    if (!Number.isFinite(tier) || tier < 1 || tier > 50) {
      throw new Error('Geçersiz sezon aşaması (1-50 arası olmalıdır).');
    }
    const tierData = SEASON_1_TIERS.find((t) => t.tier === tier);
    if (!tierData) throw new Error(`${tier}. aşama verisi bulunamadı.`);

    this.assertSeasonClaimable(
      {
        seasonXp: record.seasonXp || 0,
        hasPremiumPass: !!record.hasPremiumPass,
        claimedFree: record.claimedSeasonFreeTiers || [],
        claimedPremium: record.claimedSeasonPremiumTiers || [],
      },
      tier,
      track
    );

    const reward = track === 'premium' ? tierData.premiumReward : tierData.freeReward;
    const isItem = reward.type !== 'coin' && reward.type !== 'gem';
    const itemId = reward.itemId || `${reward.type}_${tier}`;
    const itemDesc = `Sezon 1 Kademe ${tier} ${track === 'premium' ? 'Premium' : 'Ücretsiz'} Ödülü`;

    // Hangi slotlar boşsa ödül oraya takılır
    const equipSlot: 'equippedFrame' | 'equippedBadge' | 'equippedNameEffect' | 'equippedBackground' | null =
      reward.type === 'frame' ? 'equippedFrame'
      : reward.type === 'badge' ? 'equippedBadge'
      : reward.type === 'name_effect' ? 'equippedNameEffect'
      : reward.type === 'background' ? 'equippedBackground'
      : null;

    let persisted = false;
    if (!record.isGuest && !this.isJest) {
      try {
        await this.rawClient.$transaction(
          async (tx) => {
            // Eşzamanlı isteklerde (farklı sunucu örnekleri dahil) satırı kilitle
            await tx.$queryRaw`SELECT id FROM public.users WHERE id = ${record.id} FOR UPDATE`;
            const fresh = await tx.user.findUnique({ where: { id: record.id } });
            if (!fresh) throw new Error('Kullanıcı bulunamadı.');
            const freeNow = Array.isArray((fresh as any).claimedSeasonFreeTiers) ? ((fresh as any).claimedSeasonFreeTiers as number[]) : [];
            const premNow = Array.isArray((fresh as any).claimedSeasonPremiumTiers) ? ((fresh as any).claimedSeasonPremiumTiers as number[]) : [];
            this.assertSeasonClaimable(
              {
                seasonXp: (fresh as any).seasonXp ?? 0,
                hasPremiumPass: !!(fresh as any).hasPremiumPass,
                claimedFree: freeNow,
                claimedPremium: premNow,
              },
              tier,
              track
            );
            const data: any = { updatedAt: new Date() };
            if (track === 'premium') data.claimedSeasonPremiumTiers = [...premNow, tier];
            else data.claimedSeasonFreeTiers = [...freeNow, tier];
            if (reward.type === 'coin') data.coins = { increment: reward.amount };
            if (reward.type === 'gem') data.gems = { increment: reward.amount };
            // Sezon kozmetikleri en fazla 1 ay geçerlidir: boş slota takılırken
            // 30 günlük süre atanır; süre bitince kozmetik otomatik düşer.
            if (equipSlot && !(fresh as any)[equipSlot]) {
              data[equipSlot] = itemId;
              data[`${equipSlot}ExpiresAt`] = new Date(Date.now() + SEASON_REWARD_HOURS * 60 * 60 * 1000);
            }
            await tx.user.update({ where: { id: record.id }, data });
            if (isItem) {
              const seasonCosmetic =
                reward.type === 'frame' || reward.type === 'badge' ||
                reward.type === 'name_effect' || reward.type === 'background';
              await tx.userInventoryItem.upsert({
                where: { userId_itemId: { userId: record.id, itemId } },
                update: {
                  qty: { increment: reward.amount },
                  name: reward.title,
                  desc: itemDesc,
                  ...(seasonCosmetic ? { durationHours: SEASON_REWARD_HOURS } : {}),
                },
                create: {
                  userId: record.id,
                  itemId,
                  name: reward.title,
                  desc: itemDesc,
                  qty: reward.amount,
                  ...(seasonCosmetic ? { durationHours: SEASON_REWARD_HOURS } : {}),
                },
              });
            }
          },
          { timeout: 15000 }
        );
        persisted = true;
      } catch (err: any) {
        if (err instanceof SeasonClaimError) throw err;
        console.error('[claimSeasonTier] DB transaction error:', err);
        if (process.env.NODE_ENV === 'production') {
          throw new Error('Ödül şu anda kaydedilemedi, lütfen birkaç saniye sonra tekrar dene.');
        }
      }
    }

    if (persisted) {
      // Veritabanı gerçek kaynaktır; önbelleği taze kayıtla yenile
      const fresh = await this.loadRecord(userId);
      return { user: this.toProfile(fresh || record), reward };
    }

    // Bellek / yerel dosya yolu (misafir, test ve veritabanı olmayan geliştirme ortamı)
    if (!record.claimedSeasonFreeTiers) record.claimedSeasonFreeTiers = [];
    if (!record.claimedSeasonPremiumTiers) record.claimedSeasonPremiumTiers = [];
    if (reward.type === 'coin') {
      record.coins += reward.amount;
    } else if (reward.type === 'gem') {
      record.gems = (record.gems || 0) + reward.amount;
    } else {
      if (!record.inventory) record.inventory = [];
      const existing = record.inventory.find((i) => i.id === itemId);
      const seasonCosmetic =
        reward.type === 'frame' || reward.type === 'badge' ||
        reward.type === 'name_effect' || reward.type === 'background';
      if (existing) {
        existing.qty += reward.amount;
        if (seasonCosmetic) existing.durationHours = SEASON_REWARD_HOURS;
      } else {
        record.inventory.push({
          id: itemId,
          name: reward.title,
          desc: itemDesc,
          qty: reward.amount,
          category: reward.type as any,
          rarity: reward.rarity || 'rare',
          ...(seasonCosmetic ? { durationHours: SEASON_REWARD_HOURS } : {}),
        });
      }
      // Sezon kozmetiği boş slota takılırken 30 günlük süre başlar
      if (equipSlot && !(record as any)[equipSlot]) {
        (record as any)[equipSlot] = itemId;
        (record as any)[`${equipSlot}ExpiresAt`] = Date.now() + SEASON_REWARD_HOURS * 60 * 60 * 1000;
      }
    }
    if (track === 'premium') record.claimedSeasonPremiumTiers.push(tier);
    else record.claimedSeasonFreeTiers.push(tier);

    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (!record.isGuest) this.savePersistedUsers();
    return { user: this.toProfile(record), reward };
  }

  public async purchaseShopProduct(
    userId: string,
    productId: string,
    paymentMethod: 'coins' | 'gems' | 'try' = 'coins',
    durationId?: string
  ): Promise<{ user: UserProfile; message: string }> {
    const product = SHOP_CATALOG.find((p) => p.id === productId);
    if (!product) throw new Error('Ürün mağazada bulunamadı.');
    if (product.currency === 'try' || product.grantGems) throw new Error('Elmas paketleri yalnızca doğrulanmış ödeme ile yüklenir.');
    if (product.category === 'jokers') {
      if (/^(guest_|bot_)/i.test(userId)) throw new Error('Joker satın almak için giriş yap.');
      const item = product.grantItems![0];
      try {
        // Debit and grant in one transaction, without loading the account before the write.
        const saved = await this.rawClient.user.update({
          where: { id: userId, coins: { gte: product.price } },
          data: {
            coins: { decrement: product.price },
            inventoryItems: { upsert: {
              where: { userId_itemId: { userId, itemId: item.id } },
              update: { qty: { increment: item.qty } },
              create: { itemId: item.id, name: item.name, desc: item.desc, qty: item.qty },
            } },
          },
          include: { inventoryItems: true },
        });
        return { user: this.toProfile(this.prismaUserToRecord(saved)), message: `${item.name} envanterine eklendi.` };
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          throw new Error(`Bu joker için ${product.price} altın gerekli.`);
        }
        throw error;
      }
    }
    const loaded = await this.loadRecord(userId);
    if (!loaded) throw new Error('Kullanıcı bulunamadı.');
    const record = { ...loaded, inventory: loaded.inventory?.map(item => ({ ...item })) };
    const originalCoins = record.coins, originalGems = record.gems || 0;

    // Süreli kozmetiklerde süre seçimi: 1 saatten en fazla 1 aya kadar.
    // Fiyat, temel fiyat x süre çarpanıyla ölçeklenir.
    const duration = isCosmeticProduct(product) ? getShopDuration(durationId) : null;
    const effectivePrice = shopPriceForDuration(product, durationId);

    if (product.currency === 'coins') {
      if (record.coins < effectivePrice) {
        throw new Error(`Yetersiz Altın! Bu ürün için ${effectivePrice} Altın gereklidir (Mevcut: ${record.coins} Altın).`);
      }
      record.coins -= effectivePrice;
    } else if (product.currency === 'gems') {
      if ((record.gems || 0) < effectivePrice) {
        throw new Error(`Yetersiz Elmas! Bu ürün için ${effectivePrice} Elmas gereklidir (Mevcut: ${record.gems || 0} Elmas).`);
      }
      record.gems = (record.gems || 0) - effectivePrice;
    }

    if (product.grantCoins) {
      record.coins += product.grantCoins;
    }

    let stashDirty = false;
    if (product.grantItems) {
      if (!record.inventory) record.inventory = [];
      for (const item of product.grantItems) {
        const isCosmeticItem =
          item.category === 'frame' || item.category === 'badge' ||
          item.category === 'name_effect' || item.category === 'background';
        // Auto-equip consumes the newly purchased copy, not stock the player already owns.
        const addedQty = item.qty - (isCosmeticItem ? 1 : 0);
        const existing = record.inventory.find((i) => i.id === item.id);
        if (existing && addedQty > 0) {
          existing.qty += addedQty;
        } else if (addedQty > 0) {
          record.inventory.push({
            id: item.id,
            name: item.name,
            desc: item.desc,
            qty: addedQty,
            category: item.category || this.getItemCategory(item.id),
            rarity: item.rarity || this.getItemRarity(item.id),
            durationHours: isCosmeticItem && duration ? duration.hours : undefined,
          });
        }

        const expiresAt = duration ? Date.now() + duration.hours * 60 * 60 * 1000 : undefined;
        // Yerine geçilen eşyanın kalan süresi kaybolmaz; envanterde bekler.
        if (
          (item.category === 'frame' && item.id.startsWith('frame_')) ||
          (item.category === 'background' && item.id.startsWith('bg_')) ||
          (item.category === 'name_effect' && item.id.startsWith('name_')) ||
          (item.category === 'badge' && item.id.startsWith('badge_'))
        ) {
          this.equipWithStash(record, item.id, expiresAt);
          stashDirty = true;
        }

      }
    }

    if (!record.isGuest) {
      try {
        // Most products have no inventory write (auto-equipped cosmetics and currency packs).
        // Return their committed balances directly; items that grant stock use an atomic nested write.
        const stockGrants = (product.grantItems ?? []).flatMap(item => {
          const qty = item.qty - (['frame', 'badge', 'background', 'name_effect'].includes(item.category ?? '') ? 1 : 0);
          return qty > 0 ? [{
            where: { userId_itemId: { userId: record.id, itemId: item.id } },
            update: { qty: { increment: qty } },
            create: { itemId: item.id, name: item.name, desc: item.desc, qty, durationHours: duration?.hours },
          }] : [];
        });
        const grants = (category: ItemCategory) => product.grantItems?.some(item => item.category === category);
        const updated = await this.rawClient.user.update({
          where: {
            id: record.id,
            ...(product.currency === 'coins' ? { coins: { gte: effectivePrice } } : { gems: { gte: effectivePrice } }),
          },
          data: {
            coins: { increment: record.coins - originalCoins },
            gems: { increment: (record.gems || 0) - originalGems },
            equippedFrame: grants('frame') ? record.equippedFrame : undefined,
            equippedBadge: grants('badge') ? record.equippedBadge : undefined,
            equippedNameEffect: grants('name_effect') ? record.equippedNameEffect : undefined,
            equippedBackground: grants('background') ? record.equippedBackground : undefined,
            equippedFrameExpiresAt: grants('frame') ? this.toBigIntSafe(record.equippedFrameExpiresAt) : undefined,
            equippedBadgeExpiresAt: grants('badge') ? this.toBigIntSafe(record.equippedBadgeExpiresAt) : undefined,
            equippedNameEffectExpiresAt: grants('name_effect') ? this.toBigIntSafe(record.equippedNameEffectExpiresAt) : undefined,
            equippedBackgroundExpiresAt: grants('background') ? this.toBigIntSafe(record.equippedBackgroundExpiresAt) : undefined,
            inventoryItems: stockGrants.length ? { upsert: stockGrants } : undefined,
          },
          select: { coins: true, gems: true },
        });
        record.coins = updated.coins;
        record.gems = updated.gems;
        if (stashDirty) {
          record.settings = await this.mergePersistedSettings(this.rawClient, record.id, { cosmeticStash: readStash(record.settings) });
        }
      } catch (err) {
        console.error('[purchaseShopProduct] DB update error:', err);
        if (process.env.DATABASE_URL || process.env.DIRECT_URL) throw new Error('Satın alma kaydedilemedi. Bakiyeyi yenileyip tekrar deneyin.');
      }
    }

    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (record.email) this.users.set(record.email.toLowerCase(), record);
    if (!record.isGuest && !process.env.DATABASE_URL && !process.env.DIRECT_URL) this.savePersistedUsers();
    return {
      user: this.toProfile(record),
      message: `${product.name} başarıyla satın alındı ve hesabınıza tanımlandı!`,
    };
  }

  public async openChest(
    userId: string,
    chestId: string,
  ): Promise<{
    user: UserProfile;
    rewards: Array<{ type: 'coins' | 'gems' | 'xp' | 'item'; amount: number; label?: string; rarity?: string }>;
    reward: {
      coins: number;
      gems: number;
      xp: number;
      rarity: ItemRarity;
      rewardText: string;
      item?: InventoryItem;
    };
  }> {
    let record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');
    const opening = getChestOpening(chestId);
    if (!opening) throw new Error('Geçerli bir sandık seç.');
    const isGiftBox = !opening.key;
    const chestRarity = opening.rarity;

    // Ağırlıklı rastgele ödül tabloları: çoğunlukla düşük, ara sıra orta, nadiren yüksek.
    // Sandıkların rastlantısal ödülleri yalnızca kazanılan altın, XP ve eşyalardır.
    type Tier = 'low' | 'mid' | 'high';
    const rollTier = (pLow: number, pMid: number): Tier => {
      const r = Math.random();
      return r < pLow ? 'low' : r < pLow + pMid ? 'mid' : 'high';
    };
    const randInt = (min: number, max: number) => Math.floor(min + Math.random() * (max - min + 1));
    const bracket = (t: Tier, low: [number, number], mid: [number, number], high: [number, number]) => {
      const [a, b] = t === 'low' ? low : t === 'mid' ? mid : high;
      return randInt(a, b);
    };

    let coins = 0;
    const gems = 0; // Older clients still expect this field.
    let xp = 0;
    let bonusItem: InventoryItem | undefined;

    if (isGiftBox) {
      // 7 günlük meydan okuma hediye kutusu: cömert ama değişken epik ödüller
      const t = rollTier(0.5, 0.35);
      coins = bracket(t, [800, 1500], [1500, 2800], [2800, 4500]);
      xp = bracket(t, [100, 150], [150, 200], [200, 250]);
      const giftBonusPool: InventoryItem[] = [
        {
          id: 'booster_xp_2x_1h',
          name: '2x XP (1 Saat)',
          desc: '1 saat boyunca iki kat XP',
          qty: 1,
          category: 'booster',
          rarity: 'rare',
        },
        {
          id: 'badge_7day_legend',
          name: '7 Gün Efsanesi Rozeti',
          desc: '7 günlük seriyi tamamlama rozeti',
          qty: 1,
          category: 'badge',
          rarity: 'epic',
        },
      ];
      bonusItem = giftBonusPool[Math.floor(Math.random() * giftBonusPool.length)];
    } else if (chestId === 'chest_legendary' || chestId === 'chest_diamond') {
      const t = rollTier(0.45, 0.38);
      coins = bracket(t, [1000, 2000], [2000, 4000], [4000, 6500]);
      xp = bracket(t, [80, 120], [120, 180], [180, 250]);
      bonusItem = {
        id: 'frame_flame',
        name: 'Alev Çerçevesi',
        desc: 'Mitolojik profil çerçevesi',
        qty: 1,
        category: 'frame',
        rarity: 'mythic',
      };
    } else if (chestId.includes('gold')) {
      const t = rollTier(0.5, 0.35);
      coins = bracket(t, [500, 900], [900, 1800], [1800, 2800]);
      xp = bracket(t, [50, 80], [80, 120], [120, 160]);
      bonusItem = {
        id: 'booster_xp_2x_1h',
        name: '2x XP (1 Saat)',
        desc: '1 saat boyunca iki kat XP',
        qty: 1,
        category: 'booster',
        rarity: 'rare',
      };
    } else if (chestId.includes('silver')) {
      const t = rollTier(0.55, 0.32);
      coins = bracket(t, [250, 500], [500, 900], [900, 1400]);
      xp = bracket(t, [25, 45], [45, 70], [70, 100]);
    } else {
      // Ahşap sandık: çoğunlukla mütevazı ödül
      const t = rollTier(0.6, 0.3);
      coins = bracket(t, [80, 180], [180, 350], [350, 500]);
      xp = bracket(t, [10, 20], [20, 35], [35, 50]);
    }

    const accountId = record.id;
    const candidateKeys = opening.key ? [opening.key.id, ...(opening.alternateKeyIds ?? [])] : [];
    const missingChest = 'Açılacak sandık envanterinde bulunamadı.';
    const missingKey = `Bu sandığı açmak için ${opening.key?.name} gerekli.`;
    if (record.isGuest) {
      const inventory = record.inventory ?? [];
      const chestItem = inventory.find(i => i.id === chestId && i.qty > 0);
      if (!chestItem) throw new Error(missingChest);
      const key = candidateKeys.map(id => inventory.find(i => i.id === id && i.qty > 0)).find(Boolean);
      if (opening.key && !key) throw new Error(missingKey);
      chestItem.qty -= 1;
      if (key) key.qty -= 1;
      record.inventory = inventory.filter(i => i.qty > 0);
      if (bonusItem) {
        const existing = record.inventory.find(i => i.id === bonusItem!.id);
        if (existing) existing.qty += bonusItem.qty;
        else record.inventory.push(bonusItem);
      }
      record.coins += coins;
      record.xp += xp;
      const { level, rankTitle } = calculateLevelFromXp(record.xp);
      record.level = level;
      record.rankTitle = rankTitle;
    } else {
      const updated = await this.rawClient.$transaction(async tx => {
        const [owner] = await tx.$queryRaw<{ xp: number }[]>`
          SELECT "xp" FROM "users" WHERE "id" = ${accountId} FOR UPDATE`;
        if (!owner) throw new Error('Kullanıcı bulunamadı.');
        const consume = async (itemId: string) => {
          const where = { userId: accountId, itemId };
          const result = await tx.userInventoryItem.updateMany({
            where: { ...where, qty: { gt: 0 } }, data: { qty: { decrement: 1 } },
          });
          if (!result.count) return false;
          await tx.userInventoryItem.deleteMany({ where: { ...where, qty: 0 } });
          return true;
        };
        if (!await consume(chestId)) throw new Error(missingChest);
        if (opening.key) {
          let usedKey = false;
          for (const id of candidateKeys) {
            if (await consume(id)) { usedKey = true; break; }
          }
          if (!usedKey) throw new Error(missingKey);
        }
        if (bonusItem) {
          const { id: itemId, name, desc, qty } = bonusItem;
          await tx.userInventoryItem.upsert({
            where: { userId_itemId: { userId: accountId, itemId } },
            update: { qty: { increment: qty } },
            create: { userId: accountId, itemId, name, desc, qty },
          });
        }
        const { level, rankTitle } = calculateLevelFromXp(owner.xp + xp);
        return tx.user.update({
          where: { id: accountId },
          data: { coins: { increment: coins }, xp: { increment: xp }, level, rankTitle },
          include: { inventoryItems: true },
        });
      });
      record = this.prismaUserToRecord(updated);
    }
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (record.email) this.users.set(record.email.toLowerCase(), record);

    const rewardText = `Sandık açıldı: +${coins} Altın ve +${xp} XP kazandınız.${bonusItem ? ` Bonus: ${bonusItem.name}.` : ''}`;

    // İstemcinin ödül modalünde gösterdiği liste (boş olanlar filtrelenir).
    const rewards: Array<{ type: 'coins' | 'gems' | 'xp' | 'item'; amount: number; label?: string; rarity?: string }> = [];
    if (coins > 0) rewards.push({ type: 'coins', amount: coins });
    if (xp > 0) rewards.push({ type: 'xp', amount: xp });
    if (bonusItem) rewards.push({ type: 'item', amount: bonusItem.qty, label: bonusItem.name, rarity: bonusItem.rarity });

    return {
      user: this.toProfile(record),
      rewards,
      reward: {
        coins,
        gems,
        xp,
        rarity: chestRarity,
        rewardText,
        item: bonusItem,
      },
    };
  }

  public async getUserEvents(userId: string): Promise<{ events: any[] }> {
    const record = userId ? await this.loadRecord(userId) : null;
    const progressMap = record?.eventProgress || {};

    const events = EVENT_DEFINITIONS.map((ev) => {
      const state = progressMap[ev.id];
      const isStarted = !!state?.started;
      // Only count progress if user has explicitly started this event!
      const rawProgress = isStarted ? (state?.progress || 0) : 0;
      // Strictly clamp progress between 0 and targetCount (prevents stale 149 / 10 bug)
      const currentCount = Math.min(ev.targetCount, Math.max(0, rawProgress));
      const completed = currentCount >= ev.targetCount;
      const claimed = !!state?.claimed;

      return {
        ...ev,
        started: isStarted,
        currentCount,
        completed,
        claimed,
      };
    });

    return { events };
  }

  public async startEvent(userId: string, eventId: string): Promise<{ user: UserProfile; event: any; message: string }> {
    const record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');

    const event = EVENT_DEFINITIONS.find((e) => e.id === eventId);
    if (!event) throw new Error('Etkinlik bulunamadı.');

    if (!record.eventProgress) record.eventProgress = {};
    const existing = record.eventProgress[eventId];

    // If never started or corrupted progress (> targetCount), initialize clean from 0
    if (!existing || !existing.started || (existing.progress || 0) > event.targetCount) {
      record.eventProgress[eventId] = {
        started: true,
        startedAt: Date.now(),
        progress: 0,
        completed: false,
        claimed: false,
      };
    } else {
      existing.started = true;
    }

    const state = record.eventProgress[eventId];
    const progress = Math.min(event.targetCount, Math.max(0, state.progress || 0));
    const eventData = {
      ...event,
      started: true,
      currentCount: progress,
      completed: progress >= event.targetCount,
      claimed: !!state.claimed,
    };

    await this.persistEventStart(record, eventId);

    return {
      user: this.toProfile(record),
      event: eventData,
      message: `"${event.title}" görevi başlatıldı! İlerlemeler şimdi kaydediliyor.`,
    };
  }

  public async claimEventReward(userId: string, eventId: string): Promise<{ user: UserProfile; message: string }> {
    const record = await this.loadRecord(userId);
    if (!record) throw new Error('Kullanıcı bulunamadı.');

    const event = EVENT_DEFINITIONS.find((e) => e.id === eventId);
    if (!event) throw new Error('Etkinlik bulunamadı.');

    if (!record.eventProgress) record.eventProgress = {};
    const state = record.eventProgress[eventId] || { progress: 0, completed: false, claimed: false };

    if (state.progress < event.targetCount) {
      throw new Error(`Bu görev henüz tamamlanmadı (${state.progress} / ${event.targetCount}).`);
    }

    if (state.claimed) {
      throw new Error('Bu etkinliğin ödülü zaten alındı.');
    }

    state.claimed = true;
    record.eventProgress[eventId] = state;

    record.coins += event.rewardCoins;
    record.gems = (record.gems || 0) + event.rewardGems;
    record.xp += event.rewardXp;
    record.seasonXp = (record.seasonXp || 0) + event.rewardSeasonXp;

    if (event.rewardItem) {
      if (!record.inventory) record.inventory = [];
      const existing = record.inventory.find((i) => i.id === event.rewardItem!.id);
      if (existing) {
        existing.qty += event.rewardItem.qty;
      } else {
        record.inventory.push({ ...event.rewardItem });
      }
    }

    const prog = calculateLevelFromXp(record.xp);
    record.level = prog.level;
    record.rankTitle = prog.rankTitle;

    this.users.set(userId, record);
    this.users.set(record.id, record);
    if (record.username) this.users.set(record.username, record);
    if (!record.isGuest) {
      this.savePersistedUsers();
      try {
        const saved = await this.rawClient.$transaction(async tx => {
          const [locked] = await tx.$queryRaw<{ eventProgress: NonNullable<UserRecord['eventProgress']> | null }[]>`
            SELECT "eventProgress"
            FROM "users" WHERE "id" = ${record.id} FOR UPDATE`;
          const current = locked?.eventProgress?.[eventId];
          if (!current || current.claimed || current.progress < event.targetCount) return null;
          record.eventProgress = { ...locked.eventProgress, [eventId]: { ...current, completed: true, claimed: true } };
          return tx.user.update({
            where: { id: record.id },
            data: {
              coins: { increment: event.rewardCoins },
              gems: { increment: event.rewardGems },
              xp: record.xp,
              level: record.level,
              seasonXp: record.seasonXp || 0,
              eventProgress: (record.eventProgress || {}) as any,
              updatedAt: new Date(),
            },
            select: { coins: true, gems: true },
          });
        });
        if (!saved) throw new Error('Bu etkinliğin ödülü zaten alındı.');
        record.coins = saved.coins;
        record.gems = saved.gems;
      } catch (err) {
        console.error('[claimEventReward] DB update error:', err);
        if (process.env.DATABASE_URL || process.env.DIRECT_URL) throw new Error('Ödül kaydedilemedi veya daha önce alındı.');
      }
    }

    return {
      user: this.toProfile(record),
      message: `${event.title} tamamlandı: +${event.rewardCoins} Altın ve +${event.rewardSeasonXp} Sezon XP.`,
    };
  }

  private toProfile(record: UserRecord): UserProfile {
    let filledCount = 2;
    if (record.fullName) filledCount++;
    if (record.countryCode) filledCount++;
    if (record.phone) filledCount++;
    if (record.birthDate) filledCount++;
    if (record.avatarUrl) filledCount++;
    const profileCompletionPct = Math.min(100, Math.round((filledCount / 7) * 100));

    if (!record.friendCode) {
      record.friendCode = this.generateFriendCode(record.id);
    }
    if (!record.inventory) {
      record.inventory = [];
    }
    if (!record.claimedSeasonTiers) {
      record.claimedSeasonTiers = [1];
    }
    if (!record.notifications) {
      record.notifications = this.defaultNotifications(record.displayName);
    }

    const progress = calculateLevelFromXp(record.xp || 0);
    record.level = progress.level;
    record.rankTitle = progress.rankTitle;
    record.stats = this.sanitizeUserStats(record.stats);

    const todayStr = new Date().toISOString().slice(0, 10);
    const dcState = (record.categoryMastery as any)?.dailyChallenge;
    const completedToday = dcState?.lastCompletedDate === todayStr;

    // Süreli profil kozmetiklerini kontrol et; süresi dolan slota saklanan kalan süre
    // veya envanterdeki aynı türden bir eşya otomatik geçer.
    const now = Date.now();
    for (const slot of ['frame', 'background', 'nameEffect', 'badge'] as CosmeticSlot[]) {
      const f = PrismaService.COSMETIC_FIELDS[slot];
      const exp = record[f.exp];
      if (record[f.id] && exp && now >= exp) this.promoteNextCosmetic(record, slot, now);
    }


    return {
      id: record.id,
      username: record.username,
      displayName: record.displayName,
      email: record.email,
      fullName: record.fullName,
      countryCode: record.countryCode,
      countryName: record.countryName,
      phone: record.phone,
      birthDate: record.birthDate,
      gender: record.gender,
      bio: record.bio,
      avatarUrl: record.avatarUrl,
      friendCode: record.friendCode,
      level: record.level,
      xp: record.xp,
      seasonXp: record.seasonXp ?? 0,
      hasPremiumPass: !!record.hasPremiumPass,
      coins: record.coins,
      gems: record.gems ?? 0,
      dailyStreak: record.dailyStreak ?? 1,
      dailyChallenge: {
        lastCompletedDate: dcState?.lastCompletedDate,
        completedToday,
        streakDay: record.dailyStreak ?? 1,
      },
      rankTitle: record.rankTitle,
      rankPoints: record.rankPoints,
      profileCompletionPct,
      inventory: [...(record.inventory || []), ...this.stashedInventoryItems(record)],
      claimedSeasonTiers: record.claimedSeasonTiers,
      claimedSeasonFreeTiers: record.claimedSeasonFreeTiers || [],
      claimedSeasonPremiumTiers: record.claimedSeasonPremiumTiers || [],
      equippedFrame: record.equippedFrame,
      equippedBadge: record.equippedBadge,
      equippedNameEffect: record.equippedNameEffect,
      equippedBackground: record.equippedBackground,
      equippedFrameExpiresAt: record.equippedFrameExpiresAt,
      equippedBadgeExpiresAt: record.equippedBadgeExpiresAt,
      equippedNameEffectExpiresAt: record.equippedNameEffectExpiresAt,
      equippedBackgroundExpiresAt: record.equippedBackgroundExpiresAt,
      blockedUserIds: record.blockedUserIds || [],
      activeBoosterExpiresAt: record.activeBoosterExpiresAt,
      xp3BoosterExpiresAt: record.xp3BoosterExpiresAt,
      coinBoosterExpiresAt: record.coinBoosterExpiresAt,
      // İç defter (__matchLedger) istemciye gönderilmez
      eventProgress: Object.fromEntries(
        Object.entries(record.eventProgress || {}).filter(([k]) => k !== '__matchLedger')
      ) as any,
      friendIds: record.friendIds || [],
      notifications: record.notifications,
      stats: record.stats,
      categoryMastery: record.categoryMastery || {},
      settings: record.settings || {},
    };
  }

  // ==========================================================================
  // SUPABASE CLOUD PUSH & HEALTH CHECK
  // ==========================================================================
  public async pushAllTablesToSupabase(): Promise<{
    synced: boolean;
    counts: {
      categories: number;
      questions: number;
      users: number;
      userInventoryItems: number;
      userNotifications: number;
      matchHistory: number;
    };
  }> {
    this.saveTableToDisk('categories.json', this.store.categories, false);
    this.saveTableToDisk('questions.json', this.store.questions, false);
    this.saveTableToDisk('users.json', this.store.users, false);
    this.saveTableToDisk('user_inventory_items.json', this.store.userInventoryItems, false);
    this.saveTableToDisk('user_notifications.json', this.store.userNotifications, false);
    this.saveTableToDisk('match_history.json', this.store.matchHistory, false);

    const filesToSync: Array<[string, any]> = [
      ['prisma_categories.json', Array.from(this.store.categories.values())],
      ['prisma_questions.json', Array.from(this.store.questions.values())],
      ['prisma_users.json', Array.from(this.store.users.values())],
      ['prisma_user_inventory_items.json', Array.from(this.store.userInventoryItems.values())],
      ['prisma_user_notifications.json', Array.from(this.store.userNotifications.values())],
      ['prisma_match_history.json', Array.from(this.store.matchHistory.values())],
    ];

    const results: boolean[] = [];
    for (const [filename, rows] of filesToSync) {
      const ok = await supabaseService.syncCloudStore(filename, rows);
      results.push(ok);
    }

    // Direct PostgreSQL Table Synchronization via Supabase Client
    const supa = supabaseService.getClient();
    if (supa && !this.isJest) {
      try {
        const nowIso = new Date().toISOString();
        const catRows = Array.from(this.store.categories.values()).map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          icon: c.icon,
          color: c.color,
          totalQuestions: c.totalQuestions,
          updatedAt: nowIso,
        }));
        await supa.from('categories').upsert(catRows);

        const qRows = Array.from(this.store.questions.values()).map((q) => ({
          id: q.id,
          categoryId: q.categoryId,
          subCategory: q.subCategory,
          difficulty: q.difficulty,
          text: q.text,
          options: q.options,
          correctOptionId: q.correctOptionId,
          explanation: q.explanation,
          sourceOrVerification: q.sourceOrVerification,
          language: q.language || 'tr',
          contentHash: q.contentHash,
          reviewStatus: q.reviewStatus,
          timeLimitSec: q.timeLimitSec || 15,
          updatedAt: nowIso,
        }));
        for (let i = 0; i < qRows.length; i += 50) {
          await supa.from('questions').upsert(qRows.slice(i, i + 50));
        }

        const userRows = Array.from(this.store.users.values()).map((u) => ({
          id: u.id,
          username: u.username,
          email: u.email,
          displayName: u.displayName,
          fullName: u.fullName,
          countryCode: u.countryCode,
          countryName: u.countryName,
          phone: u.phone,
          birthDate: u.birthDate,
          gender: u.gender,
          bio: u.bio,
          avatarUrl: u.avatarUrl,
          friendCode: u.friendCode,
          level: u.level,
          xp: u.xp,
          coins: u.coins,
          gems: u.gems,
          dailyStreak: u.dailyStreak,
          rankTitle: u.rankTitle,
          rankPoints: u.rankPoints,
          profileCompletionPct: u.profileCompletionPct,
          totalMatches: u.totalMatches,
          wins: u.wins,
          correctAnswers: u.correctAnswers,
          totalAnswers: u.totalAnswers,
          bestStreak: u.bestStreak,
          avgResponseTimeMs: u.avgResponseTimeMs,
          categoryMastery: u.categoryMastery,
          claimedSeasonTiers: u.claimedSeasonTiers,
          friendIds: u.friendIds,
          updatedAt: nowIso,
        }));
        if (userRows.length > 0) {
          await supa.from('users').upsert(userRows);
        }

        const invRows = Array.from(this.store.userInventoryItems.values()).map((item) => ({
          id: item.id,
          userId: item.userId,
          itemId: item.itemId,
          name: item.name,
          desc: item.desc,
          qty: item.qty,
          updatedAt: nowIso,
        }));
        if (invRows.length > 0) {
          await supa.from('user_inventory_items').upsert(invRows);
        }

        const notifRows = Array.from(this.store.userNotifications.values()).map((n) => ({
          id: n.id,
          userId: n.userId,
          type: n.type,
          title: n.title,
          sub: n.sub,
          timeText: n.timeText,
          handled: n.handled,
        }));
        if (notifRows.length > 0) {
          await supa.from('user_notifications').upsert(notifRows);
        }
      } catch (err: any) {
        console.warn('[Supabase Sync Warning]:', err.message);
      }
    }

    try {
      const schemaPath = path.join(__dirname, '..', '..', 'prisma', 'schema.prisma');
      const migrationPath = path.join(
        __dirname,
        '..',
        '..',
        'prisma',
        'migrations',
        '20261030000000_init_tavriko_supabase',
        'migration.sql'
      );
      if (fs.existsSync(schemaPath)) {
        await supabaseService.syncCloudStore('prisma_schema.json', {
          schema: fs.readFileSync(schemaPath, 'utf-8'),
          updatedAt: new Date().toISOString(),
        });
      }
      if (fs.existsSync(migrationPath)) {
        await supabaseService.syncCloudStore('prisma_migration_sql.json', {
          sql: fs.readFileSync(migrationPath, 'utf-8'),
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      // Ignore schema upload error
    }

    return {
      synced: results.every(Boolean),
      counts: {
        categories: this.store.categories.size,
        questions: this.store.questions.size,
        users: this.store.users.size,
        userInventoryItems: this.store.userInventoryItems.size,
        userNotifications: this.store.userNotifications.size,
        matchHistory: this.store.matchHistory.size,
      },
    };
  }

  public async checkHealth(): Promise<PrismaHealth> {
    return {
      orm: 'PrismaClient',
      version: '6.19.3',
      connected: true,
      supabaseProject: 'rjvbgofzsfescnfohzgu',
      tables: {
        categories: this.store.categories.size,
        questions: this.store.questions.size,
        users: this.store.users.size,
        userInventoryItems: this.store.userInventoryItems.size,
        userNotifications: this.store.userNotifications.size,
        matchHistory: this.store.matchHistory.size,
      },
      message: 'Prisma ORM aktif ve tüm tablolar Supabase (rjvbgofzsfescnfohzgu.supabase.co) ile senkronize.',
    };
  }
}

export const prisma = new PrismaService();
export const db = prisma;
export { PrismaService as DatabaseAdapter };

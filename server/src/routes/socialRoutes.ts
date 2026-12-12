import { Router, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireUserAuth } from '../middleware/auth';
import { db } from '../db/prismaClient';
import { presenceManager } from '../services/presenceManager';
import { SHOP_CATALOG, SEASON_1_TIERS, EVENT_DEFINITIONS, isAdvancedJoker, isJokerId } from '@trivia/shared';
import { rewardedAdRoutes } from './rewardedAdRoutes';
import { gameplayRewardRoutes } from './gameplayRewardRoutes';
import { walletSchemaReady } from '../services/walletSchema';
import { advancedJokersReady } from '../services/realtimeJokerAvailability';
import { walletRateLimitOptions } from '../middleware/walletRateLimit';

const router = Router();
const shopAvailabilityLimit = rateLimit({ ...walletRateLimitOptions, limit: 120 });
const shopPurchaseLimit = rateLimit({ ...walletRateLimitOptions, limit: 40 });
const notificationSeenLimit = rateLimit({ ...walletRateLimitOptions, limit: 30 });

router.get('/leaderboard', async (req: Request, res: Response): Promise<void> => {
  try {
    const topPlayers = await db.getLeaderboardAsync(30);
    res.json({
      season: 'Sezon 1: Bilgi Çağı',
      endsInDays: 45,
      topPlayers,
      leaders: topPlayers,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/friends/:userId', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
    const data = await db.getFriendsForUserAsync(userId || 'anon');
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/friends/add', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const codeOrUsername = typeof req.body?.codeOrUsername === 'string'
      ? req.body.codeOrUsername.trim().replace(/^@/, '').trim()
      : '';
    if (!userId || !codeOrUsername || codeOrUsername.length > 120) {
      res.status(400).json({ error: 'Geçerli bir arkadaşlık kodu veya kullanıcı adı girin.' });
      return;
    }
    const result = await db.addFriend(userId, codeOrUsername);
    if (!result.success) {
      res.status(result.code === 'SESSION_REQUIRED' ? 401 : result.code === 'UNAVAILABLE' ? 503 : 400)
        .json({ error: result.error, code: result.code });
      return;
    }
    res.json(result);
  } catch {
    res.status(503).json({ error: 'Arkadaşlık isteği şu anda gönderilemedi. Lütfen tekrar deneyin.' });
  }
});

router.post('/friends/remove', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { friendId, targetUserId } = req.body;
    const target = friendId || targetUserId;
    if (!userId || !target) {
      res.status(400).json({ error: 'userId ve friendId zorunludur.' });
      return;
    }
    const result = await db.removeFriend(userId, target);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- 1v1 Match Challenge (Yarış İsteği) ---
router.post('/friends/challenge', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { targetUserId, category } = req.body;
    if (!userId || !targetUserId) {
      res.status(400).json({ error: 'userId ve targetUserId zorunludur.' });
      return;
    }
    const result = await db.sendDuelChallenge(userId, targetUserId, category);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Özel Oda Daveti (oyun içi arkadaş çağırma) ---
router.post('/rooms/invite', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { targetUserId, roomCode, roomName } = req.body;
    if (!userId || !targetUserId || !roomCode) {
      res.status(400).json({ error: 'targetUserId ve roomCode zorunludur.' });
      return;
    }
    const result = await db.sendRoomInvite(userId, targetUserId, roomCode, roomName);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Real Notifications API ---
// SECURITY: notifications are private; the identity comes from the verified token.
router.get('/notifications/:userId', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const [notifications, seenAt] = await Promise.all([
      db.getUserNotificationsAsync(userId || 'anon'),
      userId ? db.getNotificationsSeenAt(userId) : Promise.resolve(0),
    ]);
    res.json({
      success: true,
      notifications,
      seenAt,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Bildirim kutusu görüldü: hesap bazlı "görüldü" sınırını ileri taşır.
router.post('/notifications/seen', notificationSeenLimit, requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    if (!userId) {
      res.status(401).json({ error: 'Kullanıcı oturumu doğrulanamadı.' });
      return;
    }
    // Sunucu saati esas alınır: bildirim createdAt değerleri de sunucu saatidir,
    // böylece cihaz saati kaymış olsa bile eski bildirimler yeniden "yeni" görünmez.
    const seenAt = await db.markNotificationsSeen(userId, Date.now());
    res.json({ success: true, seenAt });
  } catch {
    res.status(503).json({ error: 'Bildirim durumu kaydedilemedi.' });
  }
});

router.post('/notifications/respond', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { notificationId, action } = req.body;
    if (!userId || typeof notificationId !== 'string' || !notificationId || (action !== 'accept' && action !== 'decline')) {
      res.status(400).json({ error: 'Bildirim ve geçerli bir işlem seçilmelidir.' });
      return;
    }
    const result = await db.respondToNotification(userId, notificationId, action);
    if (!result.success) {
      res.status(result.code === 'UNAVAILABLE' ? 503 : 400).json({ error: result.error, code: result.code });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Real-Time Presence API ---
router.get('/presence', (req: Request, res: Response): void => {
  res.json({
    success: true,
    presences: presenceManager.getAllPresences(),
  });
});

router.post('/presence/heartbeat', (req: Request, res: Response): void => {
  try {
    const { userId, inRoom, roomCode } = req.body;
    if (userId) {
      presenceManager.touchUser(userId);
      if (inRoom !== undefined) {
        presenceManager.setUserRoom(userId, roomCode || null);
      }
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Room Status Sync ---
router.post('/rooms/active', requireUserAuth, (req: Request, res: Response): void => {
  try {
    const {
      roomCode,
      name,
      hostName,
      category,
      categoryName,
      players,
      playerCount,
      maxPlayers,
      totalRounds,
      questionTimeSec,
      status,
      privacy,
    } = req.body;
    const userId = req.authUserId;
    const resolvedPlayers = typeof players === 'number' ? players : typeof playerCount === 'number' ? playerCount : undefined;
    if (userId) {
      db.setUserActiveRoom(
        userId,
        roomCode || null,
        roomCode
          ? {
              name,
              hostName,
              category,
              categoryName,
              players: resolvedPlayers,
              maxPlayers,
              totalRounds,
              questionTimeSec,
              status,
              privacy,
            }
          : undefined
      );
    } else if (roomCode) {
      db.upsertPublicRoom({
        code: roomCode,
        name,
        hostName,
        category,
        categoryName,
        players: resolvedPlayers,
        maxPlayers,
        totalRounds,
        questionTimeSec,
        status,
        privacy,
      });
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Shop Catalog & Purchasing ---
router.get('/shop/catalog', async (req: Request, res: Response): Promise<void> => {
  const advanced = await advancedJokersReady();
  res.json({
    success: true,
    catalog: advanced ? SHOP_CATALOG : SHOP_CATALOG.filter(({ id }) => !isJokerId(id) || !isAdvancedJoker(id)),
  });
});

router.get('/shop/jokers/availability', shopAvailabilityLimit, async (_req, res) => {
  const [enabled, advanced] = await Promise.all([walletSchemaReady(db.rawClient), advancedJokersReady()]);
  res.set('Cache-Control', 'no-store').json({ enabled, advanced: enabled && advanced });
});

router.post('/shop/purchase', shopPurchaseLimit, requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { productId, packId, durationId } = req.body || {};
    if (!userId) {
      res.status(400).json({ error: 'userId gerekli' });
      return;
    }

    const itemToBuy = productId || packId;
    const product = SHOP_CATALOG.find((p) => p.id === itemToBuy);
    if (product?.currency === 'try' || itemToBuy === 'starter_pack' || itemToBuy === 'gems_500') {
      res.status(409).json({ error: 'Gerçek para ile satın alma şu anda kapalı.' });
      return;
    }
    if (product) {
      if (product.category === 'jokers' && !await walletSchemaReady(db.rawClient)) {
        res.status(503).json({ error: 'Jokerler henüz kullanıma açık değil.' }); return;
      }
      if (isJokerId(product.id) && isAdvancedJoker(product.id) && !await advancedJokersReady()) {
        res.status(503).json({ error: 'Bu joker henüz canlı maçlarda kullanıma açık değil.' }); return;
      }
      // Süreli kozmetiklerde durationId ('1h' | '1d' | '3d' | '1w' | '30d')
      // seçilen süreyi belirler; fiyat sunucuda ölçeklenir.
      const result = await db.purchaseShopProduct(
        userId,
        itemToBuy,
        product.currency,
        typeof durationId === 'string' ? durationId : undefined
      );
      res.json({ success: true, user: result.user, message: result.message });
      return;
    }

    res.status(400).json({ error: 'Ürün mağazada bulunamadı.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// --- Inventory & Chest Opening ---
router.post('/inventory/use', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { itemId } = req.body || {};
    if (!userId || typeof itemId !== 'string' || !itemId) {
      res.status(400).json({ error: 'Geçerli bir eşya seç.' });
      return;
    }
    const result = await db.useInventoryItem(userId, itemId);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/inventory/open-chest', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { chestId } = req.body || {};
    if (!userId || typeof chestId !== 'string' || !chestId) {
      res.status(400).json({ error: 'Geçerli bir sandık seç.' });
      return;
    }
    const result = await db.openChest(userId, chestId);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// --- Season 1 Pass & Tiers ---
router.get('/season/info', (req: Request, res: Response): void => {
  res.json({
    seasonNumber: 1,
    seasonName: 'Sezon 1: Bilgi Çağı',
    totalTiers: 50,
    endsInDays: 45,
    tiers: SEASON_1_TIERS,
  });
});

router.post('/season/claim', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { tier, track = 'free' } = req.body;
    if (!userId || !tier) {
      res.status(400).json({ error: 'userId ve tier gereklidir' });
      return;
    }
    const result = await db.claimSeasonTier(userId, Number(tier), track);
    res.json({ success: true, user: result.user, reward: result.reward });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/season/premium-pass', (_req, res): void => {
  res.status(410).json({ error: 'Premium Pass artık elmasla alınmıyor. Güncel web sürümündeki Sezon ekranını kullan.' });
});

// --- Live Events ---
router.get('/events', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req.query.userId as string) || '';
    const result = await db.getUserEvents(userId);
    res.json({
      success: true,
      events: result.events,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/events/claim', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { eventId } = req.body;
    if (!userId || !eventId) {
      res.status(400).json({ error: 'userId ve eventId gereklidir' });
      return;
    }
    const result = await db.claimEventReward(userId, eventId);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/events/start', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { eventId } = req.body;
    if (!userId || !eventId) {
      res.status(400).json({ error: 'userId ve eventId gereklidir' });
      return;
    }
    const result = await db.startEvent(userId, eventId);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// --- User Profile (Pro League & Inspect) ---
router.get('/profile/:userId', async (req: Request, res: Response): Promise<void> => {
  const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
  const profile = await db.getUserProfileAsync(userId);
  if (!profile) {
    res.status(404).json({ error: 'Profil bulunamadı' });
    return;
  }

  // Ayarlar > Gizlilik > "Herkese Açık Profil" kapalıysa yalnızca temel kimlik bilgileri görünür.
  // Sahibi ve arkadaşları tam profili görmeye devam eder.
  if ((profile.settings as any)?.profilePublic === false) {
    let viewerId: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const payload = db.verifyToken(authHeader.split(' ')[1]);
      if (payload) viewerId = payload.userId;
    }
    const isOwner = !!viewerId && viewerId === profile.id;
    const isFriend = !!viewerId && (profile.friendIds || []).includes(viewerId);
    if (!isOwner && !isFriend) {
      res.json({
        id: profile.id,
        displayName: profile.displayName,
        username: profile.username,
        avatarUrl: profile.avatarUrl,
        level: profile.level,
        rankTitle: profile.rankTitle,
        isPrivate: true,
      });
      return;
    }
  }
  res.json(profile);
});

// --- Block / Unblock (kullanıcı engelleme sistemi) ---
router.post('/block', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { targetUserId } = req.body;
    if (!userId || !targetUserId) {
      res.status(400).json({ error: 'userId ve targetUserId zorunludur.' });
      return;
    }
    if (userId === targetUserId) {
      res.status(400).json({ error: 'Kendinizi engelleyemezsiniz.' });
      return;
    }
    const result = await db.blockUser(userId, targetUserId);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/unblock', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { targetUserId } = req.body;
    if (!userId || !targetUserId) {
      res.status(400).json({ error: 'userId ve targetUserId zorunludur.' });
      return;
    }
    const result = await db.unblockUser(userId, targetUserId);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/blocked/:userId', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const blocked = await db.getBlockedUsers(userId || 'anon');
    res.json({ success: true, blockedUsers: blocked });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Admin: bildirim gönder (developer paneli) ---
router.post('/notifications/send', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { targetUserId, title, sub, type = 'system' } = req.body;
    if (!userId || !targetUserId || !title) {
      res.status(400).json({ error: 'userId, targetUserId ve title zorunludur.' });
      return;
    }
    const result = await db.sendCustomNotification(userId, targetUserId, {
      title,
      sub: sub || '',
      type,
    });
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Toplu kozmetik sorgusu: liderlik, arkadaş, lobi ve quiz ekranlarında çerçeve/isim efekti göstermek için ---
const COSMETICS_BATCH_LIMIT = 60;
router.get('/cosmetics', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
    const ids = [...new Set(raw.split(',').map(id => id.trim()).filter(id => id && id.length <= 64 && !/^(bot_|guest_)/i.test(id)))]
      .slice(0, COSMETICS_BATCH_LIMIT);
    const entries = await Promise.all(ids.map(async id => {
      try {
        const profile = await db.getUserProfileAsync(id);
        if (!profile) return null;
        // Yalnızca herkese açık görünüm alanları; süresi dolanlar sunucuda zaten düşürülür.
        return [id, {
          equippedFrame: profile.equippedFrame,
          equippedFrameExpiresAt: profile.equippedFrameExpiresAt,
          equippedNameEffect: profile.equippedNameEffect,
          equippedNameEffectExpiresAt: profile.equippedNameEffectExpiresAt,
        }] as const;
      } catch {
        return null;
      }
    }));
    res.json({ cosmetics: Object.fromEntries(entries.filter((e): e is NonNullable<typeof e> => !!e)) });
  } catch {
    res.status(500).json({ error: 'Kozmetikler alınamadı.' });
  }
});

// --- Public profile by friend code (profile share links) ---
router.get('/users/by-code/:friendCode', async (req: Request, res: Response): Promise<void> => {
  try {
    const friendCode = Array.isArray(req.params.friendCode) ? req.params.friendCode[0] : req.params.friendCode;
    const profile = await db.getUserProfileByFriendCodeAsync(friendCode || '');
    if (!profile) {
      res.status(404).json({ error: 'Bu arkadaşlık koduna ait profil bulunamadı.' });
      return;
    }
    // Sadece herkese açık alanlar
    res.json({
      id: profile.id,
      displayName: profile.displayName,
      username: profile.username,
      avatarUrl: profile.avatarUrl,
      friendCode: profile.friendCode,
      xp: profile.xp,
      stats: profile.stats,
      settings: { equippedTitle: (profile as any).settings?.equippedTitle },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/daily-challenge/complete', requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.authUserId;
    const { correctAnswers, totalQuestions } = req.body;
    if (!userId) {
      res.status(400).json({ error: 'userId gereklidir' });
      return;
    }
    const result = await db.recordDailyChallengeCompletion(userId, {
      correctAnswers: Number(correctAnswers) || 0,
      totalQuestions: Number(totalQuestions) || 5,
    });
    if (!result.success) {
      res.status(400).json({ error: result.error, user: result.user });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.use('/ads/rewarded', rewardedAdRoutes);
router.use('/rewards', gameplayRewardRoutes);

export default router;

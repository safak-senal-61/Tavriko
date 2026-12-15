import { isIP } from 'node:net';
import { Router, type Request, type Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { isMiniGameId } from '@trivia/shared';
import { db } from '../db/prismaClient';
import { requireUserAuth } from '../middleware/auth';

/**
 * Oyun Merkezi (mini oyunlar) uçları.
 *
 * Mini oyunlar istemcide çalışır; bu uç yalnızca BİTMİŞ oyunun sonucunu
 * yetkili oturumla alır ve ödülü sunucuda hesaplayıp hesaba yazar. Böylece
 * Oyun Merkezi ile bilgi yarışması aynı jeton/XP cüzdanını paylaşır.
 */
export const miniGameRoutes = Router();

const limitOptions = {
  windowMs: 60_000,
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
  message: { error: 'Çok fazla istek. Lütfen biraz sonra tekrar dene.' },
  keyGenerator: (req: Request) => {
    const forwarded = process.env.VERCEL === '1' ? req.get('x-forwarded-for')?.trim() : undefined;
    const ip = forwarded && isIP(forwarded) ? forwarded : req.ip || req.socket.remoteAddress;
    return ip && isIP(ip) ? ipKeyGenerator(ip) : 'unknown';
  },
};

const resultRateLimit = rateLimit({ ...limitOptions, limit: 40 });

miniGameRoutes.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

function validResultId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(value);
}

miniGameRoutes.post('/result', resultRateLimit, requireUserAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = req.authUserId;
  if (!userId) {
    res.status(401).json({ error: 'Kullanıcı oturumu doğrulanamadı.' });
    return;
  }

  const body = req.body ?? {};
  const resultId = body.resultId;
  const gameId = body.gameId;
  const score = Number(body.score);

  if (!validResultId(resultId)) {
    res.status(400).json({ error: 'Geçersiz oyun sonucu kimliği.' });
    return;
  }
  if (!isMiniGameId(gameId)) {
    res.status(400).json({ error: 'Desteklenmeyen oyun.' });
    return;
  }
  if (!Number.isFinite(score) || score < 0 || score > 1_000_000) {
    res.status(400).json({ error: 'Geçersiz skor.' });
    return;
  }

  try {
    const result = await db.recordMiniGameResult(userId, {
      resultId,
      gameId,
      score: Math.round(score),
      won: body.won === true,
      multiplayer: body.multiplayer === true,
    });
    if (!result) {
      res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
      return;
    }
    res.json({ success: true, rewards: result.rewards, user: result.user });
  } catch (err: any) {
    const message = typeof err?.message === 'string' ? err.message : 'Oyun ödülü kaydedilemedi.';
    res.status(400).json({ error: message });
  }
});

export default miniGameRoutes;

import type { UserProfile } from '@trivia/shared';
import { getApiBaseUrl } from '../config';
import { authHeaders } from '../utils/apiAuth';
import { useGameStore } from '../store/gameStore';
import type { GameResult } from './types';

/**
 * Mini oyun sonucunu sunucuya bildirir; böylece Oyun Merkezi'nde kazanılan
 * XP ve jeton, bilgi yarışmasıyla AYNI hesap cüzdanına yazılır.
 *
 * Ödül miktarı istemcide hesaplanmaz: sunucu skoru doğrular, günlük sınırı
 * uygular ve gerçekten yazılan değeri döndürür. Bağlantı yoksa oyun akışı
 * bozulmaz; sonuç yalnızca yerel ilerlemeye işlenir.
 */
export interface MiniGameRewardAck {
  xp: number;
  coins: number;
  cappedByDailyLimit: boolean;
  alreadyRecorded?: boolean;
}

export interface MiniGameResultOptions {
  multiplayer?: boolean;
  won?: boolean;
}

function createResultId(gameId: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  const clean = gameId.replace(/[^A-Za-z0-9]/g, '').slice(0, 16);
  return `${clean}${stamp}${random}`.slice(0, 80);
}

export async function submitMiniGameResult(
  gameId: string,
  result: GameResult,
  options: MiniGameResultOptions = {},
): Promise<MiniGameRewardAck | null> {
  const score = Number(result?.score);
  if (!Number.isFinite(score) || score <= 0) return null;

  try {
    const response = await fetch(`${getApiBaseUrl()}/games/result`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        resultId: createResultId(gameId),
        gameId,
        score: Math.max(0, Math.round(score)),
        multiplayer: options.multiplayer === true,
        won: options.won === true,
      }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const user = data?.user as UserProfile | undefined;
    if (user) useGameStore.getState().setUser(user);
    const rewards = data?.rewards;
    if (!rewards || !Number.isFinite(rewards.xp) || !Number.isFinite(rewards.coins)) return null;
    return {
      xp: Math.max(0, Number(rewards.xp)),
      coins: Math.max(0, Number(rewards.coins)),
      cappedByDailyLimit: rewards.cappedByDailyLimit === true,
      alreadyRecorded: rewards.alreadyRecorded === true,
    };
  } catch {
    // Çevrimdışı veya ağ hatası: yerel ilerleme yine de kaydedildi.
    return null;
  }
}

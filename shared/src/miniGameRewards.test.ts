import { describe, expect, it } from 'vitest';
import {
  applyMiniGameDailyCap,
  calculateMiniGameRewards,
  isMiniGameId,
  MINI_GAME_DAILY_COINS_CAP,
  MINI_GAME_DAILY_XP_CAP,
  MINI_GAME_MAX_COINS,
  MINI_GAME_MAX_XP,
  miniGameDayKey,
  nextMiniGameDailyUsage,
} from './miniGameRewards';

const NOW = Date.UTC(2026, 11, 16, 10, 0, 0);
const TODAY = '2026-12-16';

describe('calculateMiniGameRewards', () => {
  it('gives nothing for a zero or invalid score', () => {
    expect(calculateMiniGameRewards({ score: 0 })).toEqual({ xp: 0, coins: 0 });
    expect(calculateMiniGameRewards({ score: Number.NaN })).toEqual({ xp: 0, coins: 0 });
    expect(calculateMiniGameRewards({ score: -50 })).toEqual({ xp: 0, coins: 0 });
  });

  it('scales rewards with the square root of the score', () => {
    const low = calculateMiniGameRewards({ score: 4 });
    const mid = calculateMiniGameRewards({ score: 100 });
    const high = calculateMiniGameRewards({ score: 900 });
    expect(low.xp).toBeLessThan(mid.xp);
    expect(mid.xp).toBeLessThan(high.xp);
    expect(low.coins).toBeLessThanOrEqual(mid.coins);
    expect(mid.coins).toBeLessThanOrEqual(high.coins);
  });

  it('never exceeds the per-game caps', () => {
    const huge = calculateMiniGameRewards({ score: 999_999, multiplayer: true, won: true });
    expect(huge.xp).toBeLessThanOrEqual(MINI_GAME_MAX_XP);
    expect(huge.coins).toBeLessThanOrEqual(MINI_GAME_MAX_COINS);
  });

  it('adds a win bonus only in multiplayer wins', () => {
    const base = calculateMiniGameRewards({ score: 100 });
    const solo = calculateMiniGameRewards({ score: 100, multiplayer: false, won: true });
    const win = calculateMiniGameRewards({ score: 100, multiplayer: true, won: true });
    expect(solo).toEqual(base);
    expect(win.xp).toBeGreaterThan(base.xp);
    expect(win.coins).toBeGreaterThan(base.coins);
  });
});

describe('applyMiniGameDailyCap', () => {
  it('pays in full when nothing was earned today', () => {
    const rewards = calculateMiniGameRewards({ score: 100 });
    expect(applyMiniGameDailyCap(rewards, undefined, NOW)).toEqual({ ...rewards, cappedByDailyLimit: false });
  });

  it('ignores usage from a previous day', () => {
    const rewards = calculateMiniGameRewards({ score: 100 });
    const usage = { day: '2026-12-15', xp: 999, coins: 999 };
    expect(applyMiniGameDailyCap(rewards, usage, NOW)).toEqual({ ...rewards, cappedByDailyLimit: false });
  });

  it('pays only the remainder when close to the daily cap', () => {
    const rewards = { xp: 30, coins: 8 };
    const usage = { day: TODAY, xp: MINI_GAME_DAILY_XP_CAP - 10, coins: MINI_GAME_DAILY_COINS_CAP - 3 };
    expect(applyMiniGameDailyCap(rewards, usage, NOW)).toEqual({ xp: 10, coins: 3, cappedByDailyLimit: true });
  });

  it('pays nothing once the daily cap is reached', () => {
    const usage = { day: TODAY, xp: MINI_GAME_DAILY_XP_CAP, coins: MINI_GAME_DAILY_COINS_CAP };
    expect(applyMiniGameDailyCap({ xp: 20, coins: 5 }, usage, NOW)).toEqual({ xp: 0, coins: 0, cappedByDailyLimit: true });
  });
});

describe('nextMiniGameDailyUsage', () => {
  it('starts a fresh counter on a new day', () => {
    expect(nextMiniGameDailyUsage({ day: '2026-12-15', xp: 200, coins: 40 }, { xp: 12, coins: 4 }, NOW))
      .toEqual({ day: TODAY, xp: 12, coins: 4 });
  });

  it('accumulates within the same day', () => {
    expect(nextMiniGameDailyUsage({ day: TODAY, xp: 20, coins: 5 }, { xp: 12, coins: 4 }, NOW))
      .toEqual({ day: TODAY, xp: 32, coins: 9 });
  });
});

describe('helpers', () => {
  it('detects supported mini game ids only', () => {
    expect(isMiniGameId('quick-math')).toBe(true);
    expect(isMiniGameId('tavriko-quiz')).toBe(false);
    expect(isMiniGameId(null)).toBe(false);
  });

  it('derives the UTC day key', () => {
    expect(miniGameDayKey(NOW)).toBe(TODAY);
  });
});

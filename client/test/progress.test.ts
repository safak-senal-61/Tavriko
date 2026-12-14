import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, applyResult, currentStreak, dayKey, EMPTY_PROGRESS, levelForXp, levelProgress, parseProgress, suggestNextGame, xpForResult } from '../src/games/progress';
import { makeExpression, makeOptions, makeQuestion as mathQ, pointsFor } from '../src/games/modules/quick-math/logic';
import { COLORS, makeQuestion as clashQ } from '../src/games/modules/color-clash/logic';

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const DAY = 86_400_000;
const ctx = (played: string[] = [], now = Date.UTC(2026, 5, 10, 12)) => ({ playedGameIds: played, availableGameIds: ['a', 'b', 'c'], now });

describe('progress', () => {
  it('xp is bounded and levels grow monotonically', () => {
    expect(xpForResult({ score: 0 })).toBe(10);
    expect(xpForResult({ score: 1e9 })).toBe(70);
    expect(xpForResult({ score: NaN })).toBe(10);
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(50)).toBe(2);
    expect(levelForXp(200)).toBe(3);
    const p = levelProgress(75);
    expect(p.level).toBe(2);
    expect(p.ratio).toBeGreaterThan(0);
    expect(p.ratio).toBeLessThan(1);
  });

  it('first game unlocks first_game once and never twice', () => {
    const o1 = applyResult(EMPTY_PROGRESS, 'a', { score: 40 }, ctx());
    expect(o1.unlocked.map(a => a.id)).toContain('first_game');
    const o2 = applyResult(o1.progress, 'a', { score: 40 }, ctx(['a']));
    expect(o2.unlocked.map(a => a.id)).not.toContain('first_game');
    expect(o2.progress.totalPlays).toBe(2);
  });

  it('cross-game achievements need distinct games', () => {
    const o = applyResult(EMPTY_PROGRESS, 'c', { score: 1 }, ctx(['a', 'b']));
    expect(o.unlocked.map(a => a.id)).toEqual(expect.arrayContaining(['explorer', 'all_rounder']));
    const single = applyResult(EMPTY_PROGRESS, 'a', { score: 1 }, ctx());
    expect(single.unlocked.map(a => a.id)).not.toContain('explorer');
  });

  it('streak counts consecutive days only', () => {
    const now = Date.UTC(2026, 5, 10, 12);
    expect(currentStreak([dayKey(now), dayKey(now - DAY), dayKey(now - 2 * DAY)], now)).toBe(3);
    expect(currentStreak([dayKey(now), dayKey(now - 2 * DAY)], now)).toBe(1);
    expect(currentStreak([], now)).toBe(0);
  });

  it('parseProgress survives corrupt storage', () => {
    expect(parseProgress('{oops')).toEqual(EMPTY_PROGRESS);
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS);
    expect(parseProgress(JSON.stringify({ xp: -5, totalPlays: 'x', unlocked: { a: 1, b: 'z' } }))).toMatchObject({ xp: 0, totalPlays: 0, unlocked: { a: 1 } });
  });

  it('achievement ids are unique', () => {
    expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('suggests unplayed games first, then the least recently played, never the current one', () => {
    const hist = { a: { plays: 3, lastPlayedAt: 300 }, b: { plays: 1, lastPlayedAt: 100 } };
    expect(suggestNextGame(['a', 'b', 'c'], hist, 'a')).toBe('c');
    expect(suggestNextGame(['a', 'b'], hist, 'a')).toBe('b');
    expect(suggestNextGame(['a', 'b'], hist)).toBe('b');
    expect(suggestNextGame(['a'], hist, 'a')).toBeNull();
  });
});

describe('quick math', () => {
  it('answers are correct; options are unique, non-negative, near the answer and contain it', () => {
    const rng = seeded(7);
    for (let level = 1; level <= 12; level++) {
      for (let i = 0; i < 200; i++) {
        const q = mathQ(level, rng);
        const [a, op, b] = q.text.split(' ');
        const expected = op === '+' ? +a + +b : op === '-' ? +a - +b : +a * +b;
        expect(q.answer).toBe(expected);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
        expect(q.options.every(o => o >= 0 && Math.abs(o - q.answer) <= 25)).toBe(true);
      }
    }
  });
  it('multiplication only appears from level 3', () => {
    const rng = seeded(3);
    for (let i = 0; i < 300; i++) expect(makeExpression(1, rng).text).not.toContain('×');
  });
  it('works for tiny answers', () => {
    const o = makeOptions(0, seeded(1));
    expect(new Set(o).size).toBe(4);
    expect(o.every(v => v >= 0)).toBe(true);
  });
  it('streak points are capped', () => {
    expect(pointsFor(0)).toBe(10);
    expect(pointsFor(100)).toBe(20);
  });
});

describe('color clash', () => {
  it('ink is a real color; word differs from ink unless congruent', () => {
    const rng = seeded(11);
    for (let i = 0; i < 500; i++) {
      const q = clashQ(rng);
      expect(COLORS.map(c => c.id)).toContain(q.ink.id);
      if (q.congruent) expect(q.word.id).toBe(q.ink.id); else expect(q.word.id).not.toBe(q.ink.id);
    }
  });
});

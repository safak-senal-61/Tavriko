import { describe, expect, it } from 'vitest';
import { levelForCorrect as mathLevel, pointsFor as mathPoints } from './modules/quick-math/logic';
import { pointsFor as colorPoints } from './modules/color-clash/logic';
import { roundScore } from './modules/logo-quiz/logic';
import { sequenceLengthForLevel, stepDurationMs } from './modules/sequence-memory/logic';

describe('mini game setting effects', () => {
  it('applies sequence starting length and presentation speed', () => {
    expect(sequenceLengthForLevel(1, 5)).toBe(5);
    expect(sequenceLengthForLevel(3, 5)).toBe(7);
    expect(stepDurationMs(1, 'slow')).toBeGreaterThan(stepDurationMs(1, 'normal'));
    expect(stepDurationMs(1, 'fast')).toBeLessThan(stepDurationMs(1, 'normal'));
  });

  it('applies logo round timing and optional speed bonus', () => {
    const withBonus = roundScore(true, 4, 20, true);
    const withoutBonus = roundScore(true, 4, 20, false);
    expect(withBonus).toBe(14);
    expect(withoutBonus).toBe(10);
    expect(roundScore(false, 10, 20, true)).toBe(0);
  });

  it('applies math starting level and streak bonus switch', () => {
    expect(mathLevel(0, 3)).toBe(3);
    expect(mathLevel(4, 3)).toBe(4);
    expect(mathPoints(3, false)).toBe(10);
    expect(mathPoints(3, true)).toBe(16);
  });

  it('applies color clash streak bonus switch', () => {
    expect(colorPoints(2, false)).toBe(10);
    expect(colorPoints(2, true)).toBe(14);
  });
});

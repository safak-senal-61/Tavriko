import { calculateLevelFromXp, getXpRequiredForLevel } from './types';

describe('level curve', () => {
  it('keeps early levels reachable in a handful of matches', () => {
    expect(getXpRequiredForLevel(1)).toBe(150);
    expect(calculateLevelFromXp(149).level).toBe(1);
    expect(calculateLevelFromXp(150).level).toBe(2);
    // ~40 maç (≈25 XP) ile en az seviye 5
    expect(calculateLevelFromXp(1000).level).toBeGreaterThanOrEqual(5);
  });

  it('is monotonic and never lowers an existing player level', () => {
    for (let level = 1; level < 60; level++) {
      expect(getXpRequiredForLevel(level + 1)).toBeGreaterThanOrEqual(getXpRequiredForLevel(level));
    }
    for (const xp of [0, 500, 1300, 6500, 30000, 200000]) {
      expect(calculateLevelFromXp(xp).level).toBeGreaterThanOrEqual(1);
    }
  });
});

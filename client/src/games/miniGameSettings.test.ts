import { describe, expect, it } from 'vitest';
import {
  booleanSetting,
  coerceMiniGameSettings,
  defaultMiniGameSettings,
  numberSetting,
  stringSetting,
} from './miniGameSettings';

describe('mini game settings', () => {
  it('provides defaults for every supported mini game', () => {
    expect(defaultMiniGameSettings('sequence-memory')).toMatchObject({ startingLength: 3, maxLives: 3, speed: 'normal' });
    expect(defaultMiniGameSettings('logo-quiz')).toMatchObject({ rounds: 10, seconds: 12, speedBonus: true });
    expect(defaultMiniGameSettings('closest-guess')).toMatchObject({ rounds: 6 });
    expect(defaultMiniGameSettings('quick-math')).toMatchObject({ durationSec: 45, startingLevel: 1, streakBonus: true });
    expect(defaultMiniGameSettings('color-clash')).toMatchObject({ durationSec: 40, maxLives: 3, congruentPercent: 20 });
  });

  it('clamps numbers and rejects unknown values', () => {
    const settings = coerceMiniGameSettings('logo-quiz', {
      rounds: 999,
      seconds: 2,
      speedBonus: 'yes',
      unknown: 5,
    });
    expect(settings).toEqual({ rounds: 20, seconds: 5, speedBonus: true });
  });

  it('validates select values and ignores unsupported games', () => {
    expect(coerceMiniGameSettings('sequence-memory', { speed: 'turbo', startingLength: 4 }))
      .toEqual({ startingLength: 4, maxLives: 3, speed: 'normal' });
    expect(coerceMiniGameSettings('unknown-game', { rounds: 5 })).toEqual({});
  });

  it('exposes typed value helpers with safe fallbacks', () => {
    expect(numberSetting({ rounds: 8 }, 'rounds', 10)).toBe(8);
    expect(numberSetting({}, 'rounds', 10)).toBe(10);
    expect(booleanSetting({ speedBonus: false }, 'speedBonus', true)).toBe(false);
    expect(stringSetting({ speed: 'fast' }, 'speed', 'normal')).toBe('fast');
  });
});

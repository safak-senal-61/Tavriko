import { coerceCustomRoomSettings, clampRoomSetting } from './roomSettings';

describe('custom room settings', () => {
  it('fills missing values with safe defaults', () => {
    const { settings, error } = coerceCustomRoomSettings({});
    expect(error).toBeUndefined();
    expect(settings).toMatchObject({
      maxPlayers: 4,
      minPlayers: 2,
      totalRounds: 7,
      questionTimeSec: 20,
      readyRequired: false,
      autoStartSec: 0,
      streakBonus: true,
      lastRoundDouble: false,
      tieBreaker: 'response_time',
      noRepeatQuestions: true,
    });
  });

  it('preserves the existing room while applying a patch', () => {
    const { settings, error } = coerceCustomRoomSettings(
      { totalRounds: 12 },
      { maxPlayers: 6, minPlayers: 3, questionTimeSec: 30, tieBreaker: 'correct_answers' },
    );
    expect(error).toBeUndefined();
    expect(settings).toMatchObject({
      maxPlayers: 6,
      minPlayers: 3,
      totalRounds: 12,
      questionTimeSec: 30,
      tieBreaker: 'correct_answers',
    });
  });

  it('rejects out-of-range and inconsistent values', () => {
    expect(coerceCustomRoomSettings({ maxPlayers: 9 }).error).toBeTruthy();
    expect(coerceCustomRoomSettings({ questionTimeSec: 4 }).error).toBeTruthy();
    expect(coerceCustomRoomSettings({ autoStartSec: 301 }).error).toBeTruthy();
    expect(coerceCustomRoomSettings({ minPlayers: 6, maxPlayers: 4 }).error).toBeTruthy();
    expect(coerceCustomRoomSettings({ tieBreaker: 'random' }).error).toBeTruthy();
  });

  it('keeps the numeric wrong-answer penalty authoritative', () => {
    const disabled = coerceCustomRoomSettings({ wrongPenaltyPoints: 0 });
    expect(disabled.settings.wrongPenaltyPoints).toBe(0);
    expect(disabled.settings.penaltyForWrong).toBe(false);

    const enabled = coerceCustomRoomSettings({ wrongPenaltyPoints: 30 });
    expect(enabled.settings.wrongPenaltyPoints).toBe(30);
    expect(enabled.settings.penaltyForWrong).toBe(true);

    const legacyOff = coerceCustomRoomSettings({ penaltyForWrong: false }, { wrongPenaltyPoints: 50 });
    expect(legacyOff.settings.wrongPenaltyPoints).toBe(0);
  });

  it('preserves the mixed difficulty option used by custom rooms', () => {
    expect(coerceCustomRoomSettings({ difficulty: 'mixed' }).settings.difficulty).toBe('mixed');
  });

  it('clamps helper values to the shared limits', () => {
    expect(clampRoomSetting('totalRounds', 0)).toBe(1);
    expect(clampRoomSetting('totalRounds', 90)).toBe(40);
    expect(clampRoomSetting('questionTimeSec', 22.8)).toBe(22);
  });
});

import { evaluateTap, generateSequence, levelScore, sequenceLengthForLevel, stepDurationMs, GRID_SIZE } from '../src/games/modules/sequence-memory/logic';
import { parseHistory, recordResult } from '../src/games/hubStore';

describe('sequence memory logic', () => {
  it('generates in-range sequences without triple repeats', () => {
    for (let i = 0; i < 50; i++) {
      const s = generateSequence(12);
      expect(s).toHaveLength(12);
      s.forEach(n => expect(n >= 0 && n < GRID_SIZE).toBe(true));
      for (let k = 2; k < s.length; k++) expect(s[k] === s[k - 1] && s[k] === s[k - 2]).toBe(false);
    }
  });
  it('evaluates taps', () => {
    expect(evaluateTap([1, 2, 3], [1])).toBe('correct');
    expect(evaluateTap([1, 2, 3], [1, 2, 3])).toBe('level_complete');
    expect(evaluateTap([1, 2, 3], [1, 4])).toBe('wrong');
    expect(evaluateTap([1], [1, 1])).toBe('wrong');
  });
  it('scales level length, score and speed', () => {
    expect(sequenceLengthForLevel(1)).toBe(3);
    expect(sequenceLengthForLevel(5)).toBe(7);
    expect(levelScore(3, true)).toBe(35);
    expect(stepDurationMs(100)).toBe(280);
  });
});

describe('hub history', () => {
  it('records best score and play count', () => {
    let h = recordResult({}, 'g', { score: 40 }, 1);
    h = recordResult(h, 'g', { score: 25 }, 2);
    expect(h.g).toMatchObject({ plays: 2, bestScore: 40, lastScore: 25 });
  });
  it('parses corrupt storage safely and keeps other games untouched', () => {
    expect(parseHistory('{bad')).toEqual({});
    expect(parseHistory(null)).toEqual({});
    expect(parseHistory(JSON.stringify({ a: { plays: 1, bestScore: 5 }, b: 'x' })).a.bestScore).toBe(5);
  });
});

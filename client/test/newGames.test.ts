import { LOGO_ENTRIES, logoUri } from '../src/games/modules/logo-quiz/logoData';
import { buildQuestion, buildRounds, roundScore } from '../src/games/modules/logo-quiz/logic';
import { GUESS_QUESTIONS } from '../src/games/modules/closest-guess/questions';
import { closenessScore, parseGuess, pickQuestions, roundWinners } from '../src/games/modules/closest-guess/logic';
import { getRegistry, isPlayable } from '../src/games/registry';
import { CREDITS } from '../src/games/credits';

describe('logo quiz', () => {
  it('has unique symbols and names and builds PNG urls', () => {
    expect(new Set(LOGO_ENTRIES.map(e => e.symbol)).size).toBe(LOGO_ENTRIES.length);
    expect(new Set(LOGO_ENTRIES.map(e => e.name)).size).toBe(LOGO_ENTRIES.length);
    expect(logoUri('AAPL')).toBe('https://api.elbstream.com/logos/symbol/AAPL?format=png&size=256');
  });
  it('builds questions with 4 unique options including the answer, same-sector first', () => {
    for (const e of LOGO_ENTRIES) {
      const q = buildQuestion(e, LOGO_ENTRIES);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(e.name);
    }
    const nike = LOGO_ENTRIES.find(e => e.name === 'Nike')!;
    const sameSector = LOGO_ENTRIES.filter(e => e.sector === nike.sector).map(e => e.name);
    expect(buildQuestion(nike, LOGO_ENTRIES).options.every(o => sameSector.includes(o))).toBe(true);
  });
  it('picks distinct rounds and scores by speed', () => {
    const r = buildRounds(LOGO_ENTRIES, 10);
    expect(new Set(r.map(x => x.entry.name)).size).toBe(10);
    expect(roundScore(true, 12)).toBe(22);
    expect(roundScore(true, 0)).toBe(10);
    expect(roundScore(false, 12)).toBe(0);
  });
});

describe('closest guess', () => {
  it('parses Turkish and plain numbers', () => {
    expect(parseGuess('1.453')).toBe(1453);
    expect(parseGuess('384.400')).toBe(384400);
    expect(parseGuess('4,54')).toBe(4.54);
    expect(parseGuess('42.195')).toBe(42195);
    expect(parseGuess('abc')).toBeNull();
    expect(parseGuess('')).toBeNull();
  });
  it('closest guess wins, ties share, years use year distance', () => {
    const q = GUESS_QUESTIONS.find(x => x.id === 'republic')!;
    expect(roundWinners(q, [1922, 1930, 1900])).toEqual([0]);
    expect(roundWinners(q, [1921, 1925])).toEqual([0, 1]);
    expect(closenessScore(q, 1923)).toBe(100);
    expect(closenessScore(q, 2100)).toBe(0);
    const amount = GUESS_QUESTIONS.find(x => x.id === 'piano')!;
    expect(closenessScore(amount, 44)).toBe(50);
  });
  it('has unique question ids and picks without repeats', () => {
    expect(new Set(GUESS_QUESTIONS.map(q => q.id)).size).toBe(GUESS_QUESTIONS.length);
    expect(new Set(pickQuestions(GUESS_QUESTIONS, 6).map(q => q.id)).size).toBe(6);
  });
});

describe('registration and credits', () => {
  it('new games appear in the hub, are playable and Coming Soon stay locked', () => {
    const reg = getRegistry();
    for (const id of ['logo-quiz', 'closest-guess', 'quick-math', 'color-clash']) expect(isPlayable(reg.get(id)!)).toBe(true);
    expect(reg.discover().filter(g => !isPlayable(g)).length).toBe(1);
  });
  it('credits list names Elbstream with the pages it appears on', () => {
    const c = CREDITS.find(x => x.name.includes('Elbstream'))!;
    expect(c.url).toBe('https://elbstream.com');
    expect(c.pages.length).toBeGreaterThan(0);
  });
});

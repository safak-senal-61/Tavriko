/** Hızlı Hesap — saf mantık. */
export type Rng = () => number;
export const GAME_SECONDS = 45;
export const OPTION_COUNT = 4;

export interface MathQuestion {
  text: string;
  answer: number;
  options: number[];
}

const randInt = (rng: Rng, min: number, max: number) => min + Math.min(max - min, Math.floor(rng() * (max - min + 1)));

/** Seviye yükseldikçe sayılar büyür ve çarpma görülür. */
export function makeExpression(level: number, rng: Rng = Math.random): { text: string; answer: number } {
  const l = Math.max(1, level);
  const max = 9 + l * 6;
  const kinds = l < 3 ? ['+', '-'] : ['+', '-', '×'];
  const op = kinds[Math.min(kinds.length - 1, Math.floor(rng() * kinds.length))];
  if (op === '×') {
    const a = randInt(rng, 2, Math.min(12, 4 + l));
    const b = randInt(rng, 2, Math.min(12, 3 + l));
    return { text: `${a} × ${b}`, answer: a * b };
  }
  let a = randInt(rng, 3, max);
  let b = randInt(rng, 2, max);
  if (op === '-' && b > a) [a, b] = [b, a];
  return { text: `${a} ${op} ${b}`, answer: op === '+' ? a + b : a - b };
}

/**
 * Yanlış şıklar doğru cevabın yakınındaki sayılardır (±1, ±2, ±10 gibi tipik hesap hataları);
 * rastgele alakasız sayılar kullanılmaz. Negatif olmayan, birbirinden farklı şıklar üretir.
 */
export function makeOptions(answer: number, rng: Rng = Math.random): number[] {
  const deltas = [1, -1, 2, -2, 10, -10, 3, -3, 5, -5];
  const pool = deltas.map(d => answer + d).filter(v => v >= 0 && v !== answer);
  const picked = new Set<number>();
  // Küçük sapmaları öne al: ilk 6 aday arasından seç.
  const near = pool.slice(0, 6);
  while (picked.size < OPTION_COUNT - 1 && near.length > 0) {
    picked.add(near.splice(Math.min(near.length - 1, Math.floor(rng() * near.length)), 1)[0]);
  }
  for (const v of pool) { if (picked.size >= OPTION_COUNT - 1) break; picked.add(v); }
  for (let k = 1; picked.size < OPTION_COUNT - 1; k++) picked.add(answer + 20 + k);
  const all = [answer, ...picked];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

export function makeQuestion(level: number, rng: Rng = Math.random): MathQuestion {
  const { text, answer } = makeExpression(level, rng);
  return { text, answer, options: makeOptions(answer, rng) };
}

export function levelForCorrect(correct: number, startingLevel = 1): number {
  return Math.max(1, Math.trunc(startingLevel)) + Math.floor(correct / 4);
}

/** Doğru cevap 10 puan; seri başına +2 (en fazla +10). */
export function pointsFor(streak: number, streakBonus = true): number {
  return 10 + (streakBonus ? Math.min(10, Math.max(0, streak) * 2) : 0);
}

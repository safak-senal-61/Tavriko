import type { GuessQuestion } from './questions';

export type Rng = () => number;
export const MAX_PLAYERS = 4;

export function pickQuestions(all: GuessQuestion[], count: number, rng: Rng = Math.random): GuessQuestion[] {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, count);
}

/** "12.345,6" ve "12345.6" gibi girişleri sayıya çevirir; geçersizse null. */
export function parseGuess(raw: string): number | null {
  const t = raw.trim().replace(/\s/g, '');
  if (!t) return null;
  let norm = t;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) norm = t.replace(/\./g, '').replace(',', '.');
  else norm = t.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(norm)) return null;
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}

/** Karşılaştırılabilir hata: yılda yıl farkı / 100, diğerlerinde bağıl fark. */
export function normalizedError(q: GuessQuestion, guess: number): number {
  const diff = Math.abs(guess - q.answer);
  return q.kind === 'year' ? diff / 100 : diff / Math.max(Math.abs(q.answer), 1);
}

/** 0-100: tam isabet 100, hata %100 ve üzerinde 0. */
export function closenessScore(q: GuessQuestion, guess: number): number {
  return Math.round(100 * Math.max(0, 1 - normalizedError(q, guess)));
}

/** En yakın tahmini yapan oyuncu(lar)ın dizinleri; eşitlikte hepsi kazanır. */
export function roundWinners(q: GuessQuestion, guesses: number[]): number[] {
  if (guesses.length === 0) return [];
  const errs = guesses.map(g => Math.abs(g - q.answer));
  const best = Math.min(...errs);
  return errs.flatMap((e, i) => (Math.abs(e - best) < 1e-9 ? [i] : []));
}

export function formatNumber(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString('tr-TR', { useGrouping: n >= 10000 }) : String(n).replace('.', ',');
}

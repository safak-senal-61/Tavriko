import type { LogoEntry } from './logoData';

export type Rng = () => number;
export const ROUNDS = 10;
export const ROUND_SECONDS = 12;

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface LogoQuestion { entry: LogoEntry; options: string[] }

/** Çeldiriciler önce aynı sektörden seçilir; yetmezse diğer sektörlerden tamamlanır. Ad tekrarı olmaz. */
export function buildQuestion(entry: LogoEntry, all: LogoEntry[], rng: Rng = Math.random): LogoQuestion {
  const others = all.filter(e => e.name !== entry.name);
  const same = shuffle(others.filter(e => e.sector === entry.sector), rng);
  const rest = shuffle(others.filter(e => e.sector !== entry.sector), rng);
  const names: string[] = [];
  for (const e of [...same, ...rest]) {
    if (names.length === 3) break;
    if (!names.includes(e.name)) names.push(e.name);
  }
  return { entry, options: shuffle([entry.name, ...names], rng) };
}

export function buildRounds(all: LogoEntry[], count = ROUNDS, rng: Rng = Math.random): LogoQuestion[] {
  const seen = new Set<string>();
  const picked: LogoEntry[] = [];
  for (const e of shuffle(all, rng)) {
    if (seen.has(e.name)) continue;
    seen.add(e.name);
    picked.push(e);
    if (picked.length === count) break;
  }
  return picked.map(e => buildQuestion(e, all, rng));
}

/** Doğru: 10 puan + kalan süreye göre en çok 10 puan bonus. */
export function roundScore(correct: boolean, secondsLeft: number, maxSeconds = ROUND_SECONDS, speedBonus = true): number {
  if (!correct) return 0;
  if (!speedBonus) return 10;
  return 10 + Math.max(0, Math.min(maxSeconds, Math.ceil(secondsLeft)));
}

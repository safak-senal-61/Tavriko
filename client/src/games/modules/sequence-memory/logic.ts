/**
 * Sıra Hafızası — saf oyun mantığı (arayüzden ve diğer oyunlardan bağımsız).
 */
export const GRID_SIZE = 9;
export const START_LENGTH = 3;
export const MAX_LIVES = 3;

export type Rng = () => number;

/** `length` uzunluğunda, art arda aynı kareyi üç kez tekrarlamayan dizi üretir. */
export function generateSequence(length: number, rng: Rng = Math.random): number[] {
  const seq: number[] = [];
  while (seq.length < length) {
    const next = Math.min(GRID_SIZE - 1, Math.floor(rng() * GRID_SIZE));
    const n = seq.length;
    if (n >= 2 && seq[n - 1] === next && seq[n - 2] === next) continue;
    seq.push(next);
  }
  return seq;
}

export function sequenceLengthForLevel(level: number): number {
  return START_LENGTH + Math.max(0, level - 1);
}

export type TapOutcome = 'correct' | 'wrong' | 'level_complete';

/** Oyuncunun `taps.length`. dokunuşunu doğrular. */
export function evaluateTap(sequence: number[], taps: number[]): TapOutcome {
  const index = taps.length - 1;
  if (index < 0 || index >= sequence.length) return 'wrong';
  if (taps[index] !== sequence[index]) return 'wrong';
  return taps.length === sequence.length ? 'level_complete' : 'correct';
}

/** Seviye puanı: seviye x 10, kusursuz (hatasız) turda +5. */
export function levelScore(level: number, perfect: boolean): number {
  return level * 10 + (perfect ? 5 : 0);
}

/** Dizi gösterim hızı; seviye arttıkça kısalır ama okunabilir kalır. */
export function stepDurationMs(level: number): number {
  return Math.max(280, 620 - (level - 1) * 28);
}

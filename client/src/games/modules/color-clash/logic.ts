/** Renk Yanılgısı — saf mantık. Yazının anlamı ile rengi çelişir; oyuncu rengi seçer. */
export type Rng = () => number;
export const GAME_SECONDS = 40;
export const MAX_LIVES = 3;

export interface ClashColor { id: string; name: string; hex: string }

export const COLORS: ClashColor[] = [
  { id: 'red', name: 'Kırmızı', hex: '#E5484D' },
  { id: 'blue', name: 'Mavi', hex: '#3E8BFF' },
  { id: 'green', name: 'Yeşil', hex: '#3FB950' },
  { id: 'yellow', name: 'Sarı', hex: '#F2C94C' },
];

export interface ClashQuestion {
  /** Ekranda yazan renk adı. */
  word: ClashColor;
  /** Yazının boyandığı renk (doğru cevap). */
  ink: ClashColor;
  congruent: boolean;
}

/** `congruentChance` olasılıkla ad ve renk aynı olur; aksi halde farklı bir ad seçilir. */
export function makeQuestion(rng: Rng = Math.random, congruentChance = 0.2): ClashQuestion {
  const ink = COLORS[Math.min(COLORS.length - 1, Math.floor(rng() * COLORS.length))];
  if (rng() < congruentChance) return { word: ink, ink, congruent: true };
  const others = COLORS.filter(c => c.id !== ink.id);
  const word = others[Math.min(others.length - 1, Math.floor(rng() * others.length))];
  return { word, ink, congruent: false };
}

export function pointsFor(streak: number, streakBonus = true): number {
  return 10 + (streakBonus ? Math.min(10, Math.max(0, streak) * 2) : 0);
}

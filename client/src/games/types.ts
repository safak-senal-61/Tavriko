import type { ComponentType } from 'react';
import type { MiniGameSettings } from './miniGameSettings';

/** Kayıt defterinde (registry) tutulan oyun durumu. */
export type GameAvailability = 'available' | 'coming_soon';

/** Hub'ın oyun kartlarında ve tanıtım ekranlarında kullandığı kimlik rengi. */
export interface GameTheme {
  /** Ana vurgu (düğmeler, rozetler). */
  accent: string;
  /** Vurgunun üzerindeki yazı rengi. */
  onAccent: string;
  /** Kartın ve tanıtım ekranının zemin rengi. */
  surface: string;
  /** Çizimin ikincil rengi. */
  ink: string;
}

/** Hub, bu kimliğe göre oyuna özel çizimi (artwork) seçer. */
export type GameArtId = 'sequence-grid' | 'radar-sweep' | 'block-stack' | 'constellation' | 'logo-tiles' | 'target-scale' | 'math-ops' | 'color-ring';

export interface GameIntroContent {
  tagline: string;
  objective: string;
  howToPlay: string[];
  rules: string[];
  difficulty?: string;
}

/** Oyun modülünün aldığı sabit sözleşme. Modül yalnızca bunlara bağımlıdır. */
export interface GameModuleProps {
  /** Oyundan çıkıp Oyun Merkezi'ne döner. */
  onExit: () => void;
  /** Oyuncu kimliği (profil, ayarlar ve istatistik merkezde yönetilir). */
  player: { id: string; displayName: string; isGuest: boolean };
  /** Biten bir oyunu merkezi geçmişe/istatistiğe yazar. */
  reportResult: (result: GameResult) => void;
  /** Ses ve titreşim ayarları merkezden gelir. */
  haptics: (kind: 'light' | 'success' | 'warning') => void;
  /** Oda sahibinin seçtiği, oyun mantığında uygulanan isteğe bağlı kurallar. */
  settings?: MiniGameSettings;
}

export interface GameResult {
  score: number;
  /** Oyuna özgü kısa özet (örn. "Seviye 7"). */
  summary?: string;
}

export type GameComponentLoader = () => Promise<{ default: ComponentType<GameModuleProps> }>;

export interface GameDefinition {
  /** Benzersiz, değişmeyen kimlik (kebab-case). */
  id: string;
  title: string;
  shortDescription: string;
  category: string;
  /** Uygulama içi rota. Tavriko: '/quiz', mini oyunlar: '/games/<id>'. */
  route: string;
  /** Çizim kimliği; kapak görseli kodla üretilir, ağdan indirilmez. */
  cover: GameArtId;
  version: string;
  /** Kapalıysa oyun kesinlikle oynanamaz. */
  active: boolean;
  /** Yayında değilse hub'da hiç görünmez. */
  published: boolean;
  /** Küçük sayı önce gelir. */
  order: number;
  availability: GameAvailability;
  /** "Yeni" rozeti. */
  isNew?: boolean;
  players?: string;
  theme: GameTheme;
  intro: GameIntroContent;
  /** Oyun ekranı; yalnızca `available` oyunlarda tanımlıdır. Tembel yüklenir. */
  load?: GameComponentLoader;
}

/** Sunucudan (veya yerelden) gelebilecek, güvenli alanlarla sınırlı geçersiz kılmalar. */
export interface GameOverride {
  active?: boolean;
  published?: boolean;
  order?: number;
  availability?: GameAvailability;
  isNew?: boolean;
  version?: string;
}

export type GameOverrides = Record<string, GameOverride>;

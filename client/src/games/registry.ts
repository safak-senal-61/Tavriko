import type { GameDefinition, GameOverride, GameOverrides } from './types';

/**
 * Tavriko Oyun Merkezi — oyun kayıt defteri.
 *
 * Yeni mini oyun eklemek için:
 *  1. `modules/<oyun-kimligi>/` altında oyun modülünü yazın (varsayılan dışa aktarım: React bileşeni).
 *  2. `GAME_DEFINITIONS` dizisine tek bir kayıt ekleyin.
 * Hub, tanıtım ekranı ve gezinme kodunda değişiklik gerekmez.
 */

/** Ana Tavriko bilgi yarışması hub'da her zaman ilk ve öncelikli oyundur. */
export const QUIZ_GAME_ID = 'tavriko-quiz';
export const MINI_GAME_ROUTE_PREFIX = '/games/';

const COMING_SOON_INTRO = {
  tagline: 'Yakında',
  objective: 'Bu oyun hazırlanıyor.',
  howToPlay: [],
  rules: [],
};

export const GAME_DEFINITIONS: GameDefinition[] = [
  {
    id: 'sequence-memory',
    title: 'Sıra Hafızası',
    shortDescription: 'Yanan karelerin sırasını aklında tut ve aynen tekrar et.',
    category: 'Hafıza',
    route: `${MINI_GAME_ROUTE_PREFIX}sequence-memory`,
    cover: 'sequence-grid',
    version: '1.0.0',
    active: true,
    published: true,
    order: 10,
    availability: 'available',
    isNew: true,
    players: 'Tek oyunculu',
    theme: { accent: '#3CC9A8', onAccent: '#06241D', surface: '#0F1E1C', ink: '#B7F2E2' },
    intro: {
      tagline: 'Gözün değil, hafızan oynasın.',
      objective: 'Her turda uzayan kare dizisini doğru sırayla tekrar ederek en yüksek seviyeye ulaş.',
      howToPlay: [
        'Kareler tek tek yanar; sırayı dikkatle izle.',
        'Işıklar bitince aynı sırayla kareleri dokun.',
        'Her başarılı turda dizi bir kare uzar.',
      ],
      rules: [
        'Üç hakkın var; yanlış dokunuş bir hak götürür.',
        'Yanlıştan sonra aynı seviye yeni bir diziyle tekrar gelir.',
        'Puan: her seviye için seviye x 10, kusursuz turlarda +5 bonus.',
      ],
      difficulty: 'Orta',
    },
    load: () => import('./modules/sequence-memory/SequenceMemoryGame'),
  },
  {
    id: 'logo-quiz',
    title: 'Logo Bil',
    shortDescription: 'Dünyaca ünlü markaları logolarından tanı; süre dolmadan doğru adı seç.',
    category: 'Görsel',
    route: `${MINI_GAME_ROUTE_PREFIX}logo-quiz`,
    cover: 'logo-tiles',
    version: '1.0.0',
    active: true,
    published: true,
    order: 12,
    availability: 'available',
    isNew: true,
    players: 'Tek oyunculu',
    theme: { accent: '#FF8A4C', onAccent: '#2A1100', surface: '#1E140D', ink: '#FFD9C2' },
    intro: {
      tagline: 'Gördüğün logonun adını söyleyebilir misin?',
      objective: '10 logoyu 12 saniyelik sürelerle tanıyarak en yüksek puana ulaş.',
      howToPlay: [
        'Ekrandaki logoya bak.',
        'Dört seçenekten markanın adını seç.',
        'Ne kadar hızlı bilirsen o kadar çok puan kazanırsın.',
      ],
      rules: [
        'Her soru 12 saniye sürer; süre dolarsa soru yanlış sayılır.',
        'Doğru cevap 10 puan, kalan saniye başına +1 puan.',
        'Seçenekler aynı sektörden markalardır.',
        'Logolar Elbstream tarafından sağlanır; internet bağlantısı gerekir.',
      ],
      difficulty: 'Kolay - Orta',
    },
    load: () => import('./modules/logo-quiz/LogoQuizGame'),
  },
  {
    id: 'closest-guess',
    title: 'En Yakın Tahmin',
    shortDescription: 'Sayıyı yaz, doğru cevaba en çok yaklaşan kazansın. Arkadaşlarınla aynı cihazda yarış.',
    category: 'Tahmin',
    route: `${MINI_GAME_ROUTE_PREFIX}closest-guess`,
    cover: 'target-scale',
    version: '1.0.0',
    active: true,
    published: true,
    order: 14,
    availability: 'available',
    isNew: true,
    players: '1-4 oyuncu',
    theme: { accent: '#B5D95A', onAccent: '#1B2605', surface: '#151B0C', ink: '#E6F3B8' },
    intro: {
      tagline: 'Bilmesen de en yakın tahmin kazanır.',
      objective: 'Sorulan sayıyı tahmin et; doğru cevaba en çok yaklaşan turu kazanır.',
      howToPlay: [
        'Tek başına ya da aynı cihazda 4 kişiye kadar oyuncu ekle.',
        'Sırayla sayı kutusuna tahminini yaz; tahminler herkes yazana kadar gizli kalır.',
        'Cevap açıklanınca en yakın tahmin turu alır.',
      ],
      rules: [
        'Oyun 6 turdur.',
        'Yıl sorularında hata yıl farkıyla, diğerlerinde oransal farkla ölçülür.',
        'Eşitlikte tur birden fazla oyuncuya yazılır; genel eşitlik toplam yakınlık puanıyla bozulur.',
        'Tek oyuncuda puan, her turun yakınlık yüzdesidir (en çok 600).',
      ],
      difficulty: 'Orta',
    },
    load: () => import('./modules/closest-guess/ClosestGuessGame'),
  },
  {
    id: 'mini-02',
    title: 'Mini Oyun 02',
    shortDescription: 'Refleks ve zamanlama üzerine yeni bir meydan okuma.',
    category: 'Refleks',
    route: `${MINI_GAME_ROUTE_PREFIX}mini-02`,
    cover: 'radar-sweep',
    version: '0.0.0',
    active: false,
    published: true,
    order: 20,
    availability: 'coming_soon',
    theme: { accent: '#F2B84B', onAccent: '#2A1B00', surface: '#1E1809', ink: '#FBE3AE' },
    intro: COMING_SOON_INTRO,
  },
  {
    id: 'mini-03',
    title: 'Mini Oyun 03',
    shortDescription: 'Mantık ve strateji becerilerini sınayan bir bulmaca.',
    category: 'Mantık',
    route: `${MINI_GAME_ROUTE_PREFIX}mini-03`,
    cover: 'block-stack',
    version: '0.0.0',
    active: false,
    published: true,
    order: 30,
    availability: 'coming_soon',
    theme: { accent: '#E8664F', onAccent: '#2C0A04', surface: '#211210', ink: '#F9C5BB' },
    intro: COMING_SOON_INTRO,
  },
  {
    id: 'mini-04',
    title: 'Mini Oyun 04',
    shortDescription: 'Kelimelerle kurulan, arkadaşlarınla oynanacak bir oyun.',
    category: 'Kelime',
    route: `${MINI_GAME_ROUTE_PREFIX}mini-04`,
    cover: 'constellation',
    version: '0.0.0',
    active: false,
    published: true,
    order: 40,
    availability: 'coming_soon',
    theme: { accent: '#6C9BFF', onAccent: '#07142E', surface: '#0E1626', ink: '#C6D8FF' },
    intro: COMING_SOON_INTRO,
  },
];

/** Uzaktan gelen geçersiz kılmaları yalnızca izinli alanlarla sınırlar. */
export function sanitizeOverride(raw: unknown): GameOverride {
  if (!raw || typeof raw !== 'object') return {};
  const r = raw as Record<string, unknown>;
  const out: GameOverride = {};
  if (typeof r.active === 'boolean') out.active = r.active;
  if (typeof r.published === 'boolean') out.published = r.published;
  if (typeof r.isNew === 'boolean') out.isNew = r.isNew;
  if (typeof r.order === 'number' && Number.isFinite(r.order)) out.order = r.order;
  if (r.availability === 'available' || r.availability === 'coming_soon') out.availability = r.availability;
  if (typeof r.version === 'string' && r.version.length <= 20) out.version = r.version;
  return out;
}

export function sanitizeOverrides(raw: unknown): GameOverrides {
  const source = raw && typeof raw === 'object' ? ((raw as { games?: unknown }).games ?? raw) : null;
  if (!source || typeof source !== 'object') return {};
  const out: GameOverrides = {};
  for (const [id, value] of Object.entries(source as Record<string, unknown>)) {
    if (typeof id === 'string' && id.length <= 64) out[id] = sanitizeOverride(value);
  }
  return out;
}

/** Oyun gerçekten oynanabilir mi? Kapalı veya "yakında" oyunlar hiçbir koşulda oynanamaz. */
export function isPlayable(game: GameDefinition): boolean {
  return game.active && game.published && game.availability === 'available' && typeof game.load === 'function';
}

export interface GameRegistry {
  all(): GameDefinition[];
  /** Hub'da gösterilecek (yayınlanmış) mini oyunlar, `order` sırasıyla. */
  discover(): GameDefinition[];
  get(id: string): GameDefinition | undefined;
  /** Rota veya kimlikten oyunu çözer. */
  resolve(routeOrId: string): GameDefinition | undefined;
  register(game: GameDefinition): void;
}

export function createGameRegistry(definitions: GameDefinition[], overrides: GameOverrides = {}): GameRegistry {
  const list = [...definitions];
  const merge = (g: GameDefinition): GameDefinition => {
    const o = overrides[g.id];
    return o ? { ...g, ...o } : g;
  };
  const sorted = () => list.map(merge).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return {
    all: sorted,
    discover: () => sorted().filter(g => g.published && g.id !== QUIZ_GAME_ID),
    get: id => sorted().find(g => g.id === id),
    resolve: key => sorted().find(g => g.id === key || g.route === key),
    register: game => {
      if (list.some(g => g.id === game.id)) throw new Error(`Game id already registered: ${game.id}`);
      list.push(game);
    },
  };
}

export function getRegistry(overrides: GameOverrides = {}): GameRegistry {
  return createGameRegistry(GAME_DEFINITIONS, overrides);
}

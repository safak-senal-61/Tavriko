// ============================================================================
// TAVRIKO — Cosmetic Definitions (Frame / Background / Name Effect / Badge)
// ============================================================================
// Süreli (rental) profil kozmetikleri: WePlay tarzı her kozmetik 1 SAAT
// geçerlidir. Kuşanılınca süre başlar; süre bitince sunucu ve istemci
// otomatik olarak eşyayı düşürür (envanter kartındaki bar da biter).
// ----------------------------------------------------------------------------
import type { ItemRarity } from './types';
import { NICK_STYLES } from './nickStyles';

export const COSMETIC_RENTAL_HOURS = 1;
export const COSMETIC_RENTAL_MS = COSMETIC_RENTAL_HOURS * 60 * 60 * 1000;

export type CosmeticKind = 'frame' | 'background' | 'name_effect' | 'badge';

/**
 * Herkese açık profil JSON'undan geçerli kozmetikleri çıkarır.
 * expiresAt kontrolü yapar — süresi dolmuşsa null döner.
 */
export function extractProfileCosmetics(profile: {
  equippedFrame?: string;
  equippedBackground?: string;
  equippedNameEffect?: string;
  equippedBadge?: string;
  equippedFrameExpiresAt?: number;
  equippedBackgroundExpiresAt?: number;
  equippedNameEffectExpiresAt?: number;
  equippedBadgeExpiresAt?: number;
}): {
  frame: CosmeticDef | null;
  background: CosmeticDef | null;
  nameEffect: CosmeticDef | null;
  badge: CosmeticDef | null;
} {
  const now = Date.now();
  const frameActive =
    !!profile.equippedFrame &&
    (!profile.equippedFrameExpiresAt || profile.equippedFrameExpiresAt > now);
  const bgActive =
    !!profile.equippedBackground &&
    (!profile.equippedBackgroundExpiresAt || profile.equippedBackgroundExpiresAt > now);
  const nameActive =
    !!profile.equippedNameEffect &&
    (!profile.equippedNameEffectExpiresAt || profile.equippedNameEffectExpiresAt > now);
  const badgeActive =
    !!profile.equippedBadge &&
    (!profile.equippedBadgeExpiresAt || profile.equippedBadgeExpiresAt > now);

  return {
    frame: frameActive ? getFrameDef(profile.equippedFrame) : null,
    background: bgActive ? getBackgroundDef(profile.equippedBackground) : null,
    nameEffect: nameActive ? getNameEffectDef(profile.equippedNameEffect) : null,
    badge: badgeActive ? (getCosmeticDef(profile.equippedBadge) as CosmeticDef | null) : null,
  };
}

export interface CosmeticDef {
  id: string;
  kind: CosmeticKind;
  name: string;
  desc: string;
  rarity: ItemRarity;
  /** Profil kartı üzerinde gözükür */
  visual: {
    /** Çerçeve renkleri — ilk ve ikinci sınır rengi */
    ringColor?: string;
    ringColor2?: string;
    /** Arkaplan renkleri */
    bgColor?: string;
    bgColor2?: string;
    /** İsim rengi / gradyan renkleri */
    nameColor?: string;
    nameColor2?: string;
    /** İsim parıltı efektinin türü */
    nameGlow?: 'gold' | 'fire' | 'ice' | 'rainbow' | 'emerald' | 'toxic' | 'candy' | 'shadow' | 'plasma' | 'none';
    /** Animasyon etiketi (CSS'e taşınmaz, sadece bilgi) */
    anim?: 'flame' | 'pulse' | 'shimmer' | 'none';
    icon?: string;
    /**
     * Pro/VIP temaları: yalnızca arka plan değil, uygulama arayüzünün bazı
     * yerlerini (üst parlama, alt ışık küreleri, vurgu rengi) süresi boyunca
     * değiştirir. Süre bitince arayüz otomatik eski haline döner.
     */
    ui?: {
      /** Ana vurgu rengi (parlama halkaları, çerçeve parıltıları) */
      accent: string;
      /** İkincil vurgu rengi */
      accent2: string;
      /** Arka plan üst katman tonu */
      bgTint: string;
    };
  };
}

// ---------------------------------------------------------------------------
// AVATAR ÇERÇEVELERİ
// ---------------------------------------------------------------------------
export const FRAME_DEFS: CosmeticDef[] = [
  {
    id: 'frame_neon',
    kind: 'frame',
    name: 'Siber Neon Çerçeve',
    desc: 'Göz alıcı neon mavi ve pembe siber ışık halkası.',
    rarity: 'epic',
    visual: { ringColor: '#38BDF8', ringColor2: '#F472B6', anim: 'pulse', icon: '💠' },
  },
  {
    id: 'frame_gold',
    kind: 'frame',
    name: 'Kraliyet Altın Çerçeve',
    desc: '24 ayar parıldayan kraliyet altın halkası.',
    rarity: 'legendary',
    visual: { ringColor: '#FFC43D', ringColor2: '#F59E0B', anim: 'shimmer', icon: '✦' },
  },
  {
    id: 'frame_flame',
    kind: 'frame',
    name: 'Alev Çerçevesi',
    desc: 'Her maçta rakiplerinize meydan okuyan mitolojik alev halkası.',
    rarity: 'mythic',
    visual: { ringColor: '#F97316', ringColor2: '#EF4444', anim: 'flame', icon: '🔥' },
  },
  {
    id: 'frame_ice',
    kind: 'frame',
    name: 'Buz Kristal Çerçeve',
    desc: 'Buz mavisi ve mor kristallerden oluşan ışıltılı halka.',
    rarity: 'epic',
    visual: { ringColor: '#A5F3FC', ringColor2: '#22D3EE', anim: 'shimmer', icon: '❄️' },
  },
  {
    id: 'frame_dragon_phoenix',
    kind: 'frame',
    name: 'Ejderha ve Anka Çerçevesi',
    desc: 'Kadim ejderha ve alevden ankanın çevrelediği işlemeli halka.',
    rarity: 'mythic',
    visual: { ringColor: '#FFAC57', ringColor2: '#C9402D', anim: 'flame' },
  },
  {
    id: 'frame_steampunk',
    kind: 'frame',
    name: 'Buhar Zırhı Çerçevesi',
    desc: 'Pirinç dişliler, zırhlı kanatlar ve mavi ışıklarla işlenmiş halka.',
    rarity: 'legendary',
    visual: { ringColor: '#D7AC64', ringColor2: '#78BAFF', anim: 'pulse' },
  },
  {
    id: 'frame_emerald',
    kind: 'frame',
    name: 'Zümrüt Orman Çerçevesi',
    desc: 'Tropik ormandan ilham alan zümrüt yeşili halka.',
    rarity: 'rare',
    visual: { ringColor: '#34D399', ringColor2: '#10B981', anim: 'pulse', icon: '🌿' },
  },
  {
    id: 'frame_violet',
    kind: 'frame',
    name: 'Menekşe Astral Çerçeve',
    desc: 'Gece gökyüzünü andıran mor-menekşe astral ışık.',
    rarity: 'epic',
    visual: { ringColor: '#A78BFA', ringColor2: '#8B5CF6', anim: 'pulse', icon: '🌀' },
  },
];

// ---------------------------------------------------------------------------
// PROFİL ARKA PLANLARI
// ---------------------------------------------------------------------------
export const BACKGROUND_DEFS: CosmeticDef[] = [
  {
    id: 'bg_nebula',
    kind: 'background',
    name: 'Nebula Profil Arka Planı',
    desc: 'Derin uzay ve mor galaksi temalı profil arka planı.',
    rarity: 'legendary',
    visual: {
      bgColor: '#2E1065',
      bgColor2: '#7C3AED',
      anim: 'shimmer',
      icon: '🌌',
    },
  },
  {
    id: 'bg_royal_purple',
    kind: 'background',
    name: 'Kraliyet Moru Teması',
    desc: 'Altın yıldızlı kraliyet kadifesi arka plan.',
    rarity: 'mythic',
    visual: {
      bgColor: '#1E0E45',
      bgColor2: '#4C1D95',
      anim: 'pulse',
      icon: '✦',
    },
  },
  {
    id: 'bg_sunset',
    kind: 'background',
    name: 'Gün Batımı Teması',
    desc: 'Sıcak turuncu-mor gün batımı profil arka planı.',
    rarity: 'epic',
    visual: {
      bgColor: '#7C2D12',
      bgColor2: '#C2410C',
      anim: 'shimmer',
      icon: '🌅',
    },
  },
  {
    id: 'bg_forest',
    kind: 'background',
    name: 'Orman Sabahı Teması',
    desc: 'Yeşil ve amber orman sabahı profil arka planı.',
    rarity: 'rare',
    visual: {
      bgColor: '#14532D',
      bgColor2: '#166534',
      anim: 'pulse',
      icon: '🌳',
    },
  },
  {
    id: 'bg_night_city',
    kind: 'background',
    name: 'Gece Şehri Teması',
    desc: 'Neon panelli gece şehri profil arka planı.',
    rarity: 'epic',
    visual: {
      bgColor: '#0F172A',
      bgColor2: '#1E293B',
      anim: 'shimmer',
      icon: '🌃',
    },
  },
  {
    id: 'bg_misty_pines',
    kind: 'background',
    name: 'Sisli Çam Ormanı Teması',
    desc: 'Gün doğumunda sisli çam ormanı ve dağ silüetleri.',
    rarity: 'rare',
    visual: { bgColor: '#14331F', bgColor2: '#C97B2A', anim: 'shimmer', icon: '🌲' },
  },
  {
    id: 'bg_ocean_waves',
    kind: 'background',
    name: 'Turkuaz Dalgalar Teması',
    desc: 'Havadan görünen turkuaz okyanus ve köpüklü dalgalar.',
    rarity: 'rare',
    visual: { bgColor: '#064E5A', bgColor2: '#14B8C4', anim: 'shimmer', icon: '🌊' },
  },
  {
    id: 'bg_blacksea_coast',
    kind: 'background',
    name: 'Karadeniz Kıyısı Teması',
    desc: 'Yeşil yamaçlar ve gün batımında Karadeniz kıyısı.',
    rarity: 'epic',
    visual: { bgColor: '#1F4D2B', bgColor2: '#D97A2B', anim: 'shimmer', icon: '🏞️' },
  },
  {
    id: 'bg_cyber_city',
    kind: 'background',
    name: 'Siber Şehir Teması',
    desc: 'Camgöbeği ve turuncu ışıklı fütüristik gece şehri.',
    rarity: 'legendary',
    visual: { bgColor: '#06212E', bgColor2: '#F97316', anim: 'shimmer', icon: '🌆' },
  },
  {
    id: 'bg_warm_waves',
    kind: 'background',
    name: 'Sıcak Dalgalar Teması',
    desc: 'Turuncu, mercan ve sarı akışkan dalgalar.',
    rarity: 'rare',
    visual: { bgColor: '#9A3412', bgColor2: '#F59E0B', anim: 'shimmer', icon: '🔥' },
  },
  {
    id: 'bg_lowpoly_peaks',
    kind: 'background',
    name: 'Low-Poly Zirveler Teması',
    desc: 'Mavi ve beyaz geometrik dağ manzarası.',
    rarity: 'epic',
    visual: { bgColor: '#0B3A8C', bgColor2: '#60A5FA', anim: 'shimmer', icon: '🔷' },
  },
  {
    id: 'bg_desert_dunes',
    kind: 'background',
    name: 'Çöl Kumulları Teması',
    desc: 'Altın saatte yumuşak gölgeli çöl kumulları.',
    rarity: 'epic',
    visual: { bgColor: '#7C3A12', bgColor2: '#F59E0B', anim: 'shimmer', icon: '🏜️' },
  },
  {
    id: 'bg_topo_green',
    kind: 'background',
    name: 'Yeşil Harita Teması',
    desc: 'Koyu zeminde yeşil topografik çizgiler.',
    rarity: 'rare',
    visual: { bgColor: '#03130A', bgColor2: '#16A34A', anim: 'shimmer', icon: '🗺️' },
  },
  {
    id: 'bg_alpine_snow',
    kind: 'background',
    name: 'Karlı Alpler Teması',
    desc: 'Berrak mavi gökyüzü altında karlı zirveler.',
    rarity: 'legendary',
    visual: { bgColor: '#1D4ED8', bgColor2: '#BFDBFE', anim: 'shimmer', icon: '🏔️' },
  },
  // --- YENİ: Pro/VIP Temaları (arayüzü de değiştirir) ---
  {
    id: 'bg_pro_gold',
    kind: 'background',
    name: 'Pro Altın Kraliyet Teması',
    desc: 'Altın yağmuru ve kraliyet parıltısı: profilin ve uygulamanın tamamı 1 saat boyunca altın kraliyet temasına bürünür.',
    rarity: 'mythic',
    visual: {
      bgColor: '#3B2105',
      bgColor2: '#B8860B',
      anim: 'shimmer',
      icon: '✦',
      ui: { accent: '#FFC43D', accent2: '#FFE27A', bgTint: 'rgba(255, 196, 61, 0.10)' },
    },
  },
  {
    id: 'bg_vip_neon',
    kind: 'background',
    name: 'VIP Neon Teması',
    desc: 'Siberpunk neon şehir: mor-cyan neon ışıklarla profil ve uygulama arayüzü 1 saat boyunca VIP moduna geçer.',
    rarity: 'legendary',
    visual: {
      bgColor: '#12002E',
      bgColor2: '#7C3AED',
      anim: 'pulse',
      icon: '💜',
      ui: { accent: '#D946EF', accent2: '#22D3EE', bgTint: 'rgba(217, 70, 239, 0.08)' },
    },
  },
  {
    id: 'bg_galaxy_vip',
    kind: 'background',
    name: 'Galaksi VIP Teması',
    desc: 'Yıldız tozu ve nebula: tüm uygulama arayüzü 1 saat boyunca derin galaksi moru-kuvars VIP temasına döner.',
    rarity: 'mythic',
    visual: {
      bgColor: '#0B0330',
      bgColor2: '#6D28D9',
      anim: 'shimmer',
      icon: '🌌',
      ui: { accent: '#8B5CF6', accent2: '#67E8F9', bgTint: 'rgba(139, 92, 246, 0.09)' },
    },
  },
];

// ---------------------------------------------------------------------------
// İSİM EFEKTLERİ — Animated Nick paketlerinden türetilir (bkz. nickStyles.ts)
// ---------------------------------------------------------------------------
export const NAME_EFFECT_DEFS: CosmeticDef[] = NICK_STYLES.map((s) => ({
  id: s.styleId,
  kind: 'name_effect' as const,
  name: s.name,
  desc: s.desc,
  rarity: s.rarity,
  visual: {
    nameColor: s.palette.base,
    nameColor2: s.palette.colors[1] ?? s.palette.base,
    anim: 'shimmer' as const,
    icon: s.icon,
  },
}));

// ---------------------------------------------------------------------------
// ROZETLER (görev ödülleri ve daha önce dağıtılan rozetler)
// ---------------------------------------------------------------------------
export const BADGE_DEFS: CosmeticDef[] = [
  {
    id: 'badge_trivia_master',
    kind: 'badge',
    name: 'Bilgi Efendisi Rozeti',
    desc: 'Prestijli altın bilgi şövalyesi mührü.',
    rarity: 'epic',
    visual: { icon: '🛡️' },
  },
  {
    id: 'badge_speed_demon',
    kind: 'badge',
    name: 'Hız Canavarı Rozeti',
    desc: 'Refleks ustalarına özel turkuaz hız mührü. 1 saat geçerlidir.',
    rarity: 'epic',
    visual: { icon: '⚡' },
  },
  {
    id: 'badge_champion',
    kind: 'badge',
    name: 'Şampiyon Kupası Rozeti',
    desc: 'Zirvedeki oyuncuların kızıl-altın şampiyonluk mührü. 1 saat geçerlidir.',
    rarity: 'legendary',
    visual: { icon: '🏆' },
  },
  {
    id: 'badge_night_owl',
    kind: 'badge',
    name: 'Gece Kuşu Rozeti',
    desc: 'Ay ve yıldızlı gece mavisi mühür. 1 saat geçerlidir.',
    rarity: 'rare',
    visual: { icon: '🌙' },
  },
  {
    id: 'badge_veteran',
    kind: 'badge',
    name: 'Kıdemli Oyuncu Rozeti',
    desc: 'Bronz-vintage kıdem madalyası.',
    rarity: 'rare',
    visual: { icon: '🎖️' },
  },
  {
    id: 'badge_genius',
    kind: 'badge',
    name: 'Dahi Beyin Rozeti',
    desc: 'Sinaps parıltılı turkuaz-beyaz dahi mührü.',
    rarity: 'epic',
    visual: { icon: '🧠' },
  },
  {
    id: 'badge_social_player',
    kind: 'badge',
    name: 'Sosyal Oyuncu Rozeti',
    desc: 'Tavriko’da karşılıklı arkadaşlıklar kuranlara özel.',
    rarity: 'rare',
    visual: { icon: '🤝' },
  },
  {
    id: 'badge_consistent_player',
    kind: 'badge',
    name: 'İstikrarlı Oyuncu Rozeti',
    desc: 'Farklı günlerde arenaya geri dönenlere özel.',
    rarity: 'rare',
    visual: { icon: '📅' },
  },
  {
    id: 'badge_season_1_champ',
    kind: 'badge',
    name: 'Sezon 1 Şampiyonu Rozeti',
    desc: 'Sezon 1’i tamamlayanların efsanevi mührü. 1 saat geçerlidir.',
    rarity: 'legendary',
    visual: { icon: '✦' },
  },
];

export const COSMETIC_DEFS: CosmeticDef[] = [
  ...FRAME_DEFS,
  ...BACKGROUND_DEFS,
  ...NAME_EFFECT_DEFS,
  ...BADGE_DEFS,
];

export function getCosmeticDef(id: string | undefined | null): CosmeticDef | null {
  if (!id) return null;
  return COSMETIC_DEFS.find((c) => c.id === id) || null;
}

export function getFrameDef(id: string | undefined | null): CosmeticDef | null {
  const d = getCosmeticDef(id);
  return d && d.kind === 'frame' ? d : null;
}

export function getBackgroundDef(id: string | undefined | null): CosmeticDef | null {
  const d = getCosmeticDef(id);
  return d && d.kind === 'background' ? d : null;
}

export function getNameEffectDef(id: string | undefined | null): CosmeticDef | null {
  const d = getCosmeticDef(id);
  return d && d.kind === 'name_effect' ? d : null;
}

export function getBadgeDef(id: string | undefined | null): CosmeticDef | null {
  const d = getCosmeticDef(id);
  return d && d.kind === 'badge' ? d : null;
}

/**
 * Süreli kozmetik süresi dolmuş mu kontrol eder.
 * (expiresAt undefined ise süresiz kabul edilir — sadece sistem kaynaklı kozmetikler)
 */
export function isCosmeticExpired(expiresAt: number | null | undefined): boolean {
  if (expiresAt === null || expiresAt === undefined) return false;
  return Date.now() >= expiresAt;
}

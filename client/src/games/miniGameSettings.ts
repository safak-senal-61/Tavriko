/**
 * Mini oyunların gerçekten uygulanan ayarları.
 *
 * Her ayarın karşılığı oyun mantığında bir parametredir; burada tanımlanmayan
 * bir seçenek arayüzde gösterilmez. Arkadaşla yarışta oda sahibi bu değerleri
 * seçer, kanal üzerinden paylaşır ve tüm oyuncular aynı kurallarla oynar.
 */

export type MiniGameSettingValue = number | string | boolean;

export interface MiniGameSettingDefinition {
  key: string;
  label: string;
  description: string;
  kind: 'number' | 'select' | 'toggle';
  default: MiniGameSettingValue;
  min?: number;
  max?: number;
  unit?: string;
  options?: { value: string; label: string }[];
}

export interface MiniGameSettingsDefinition {
  title: string;
  settings: MiniGameSettingDefinition[];
}

export const MINI_GAME_SETTINGS: Record<string, MiniGameSettingsDefinition> = {
  'sequence-memory': {
    title: 'Sıra Hafızası Kuralları',
    settings: [
      { key: 'startingLength', label: 'Başlangıç dizisi', description: 'İlk turda kaç kare yanacağını belirler.', kind: 'number', default: 3, min: 2, max: 6, unit: 'kare' },
      { key: 'maxLives', label: 'Can sayısı', description: 'Yanlış dokunuşta azalan hak sayısı.', kind: 'number', default: 3, min: 1, max: 5, unit: 'can' },
      { key: 'speed', label: 'Gösterim hızı', description: 'Karelerin yanma temposunu belirler.', kind: 'select', default: 'normal', options: [
        { value: 'slow', label: 'Yavaş' }, { value: 'normal', label: 'Normal' }, { value: 'fast', label: 'Hızlı' },
      ] },
    ],
  },
  'logo-quiz': {
    title: 'Logo Bil Kuralları',
    settings: [
      { key: 'rounds', label: 'Logo sayısı', description: 'Yarışta kaç logo sorulacağını belirler.', kind: 'number', default: 10, min: 5, max: 20, unit: 'soru' },
      { key: 'seconds', label: 'Soru süresi', description: 'Her logo için ayrılan süre.', kind: 'number', default: 12, min: 5, max: 30, unit: 'sn' },
      { key: 'speedBonus', label: 'Hız bonusu', description: 'Kalan süreye göre ek puan verilir.', kind: 'toggle', default: true },
    ],
  },
  'closest-guess': {
    title: 'En Yakın Tahmin Kuralları',
    settings: [
      { key: 'rounds', label: 'Tur sayısı', description: 'Kaç tahmin sorusu oynanacağını belirler.', kind: 'number', default: 6, min: 3, max: 10, unit: 'tur' },
    ],
  },
  'quick-math': {
    title: 'Hızlı Hesap Kuralları',
    settings: [
      { key: 'durationSec', label: 'Oyun süresi', description: 'Toplam yarış süresi.', kind: 'number', default: 45, min: 20, max: 120, unit: 'sn' },
      { key: 'startingLevel', label: 'Başlangıç seviyesi', description: 'İlk işlemlerin zorluk seviyesi.', kind: 'number', default: 1, min: 1, max: 5, unit: 'seviye' },
      { key: 'streakBonus', label: 'Seri bonusu', description: 'Art arda doğru cevaplarda ek puan verilir.', kind: 'toggle', default: true },
    ],
  },
  'color-clash': {
    title: 'Renk Yanılgısı Kuralları',
    settings: [
      { key: 'durationSec', label: 'Oyun süresi', description: 'Toplam yarış süresi.', kind: 'number', default: 40, min: 20, max: 120, unit: 'sn' },
      { key: 'maxLives', label: 'Can sayısı', description: 'Yanlış cevapta azalan hak sayısı.', kind: 'number', default: 3, min: 1, max: 5, unit: 'can' },
      { key: 'congruentPercent', label: 'Aynı renk oranı', description: 'Yazı ile rengin aynı olduğu soru yüzdesi.', kind: 'number', default: 20, min: 0, max: 50, unit: '%' },
      { key: 'streakBonus', label: 'Seri bonusu', description: 'Art arda doğru cevaplarda ek puan verilir.', kind: 'toggle', default: true },
    ],
  },
};

export type MiniGameSettings = Record<string, MiniGameSettingValue>;

export function defaultMiniGameSettings(gameId: string): MiniGameSettings {
  const definition = MINI_GAME_SETTINGS[gameId];
  if (!definition) return {};
  return Object.fromEntries(definition.settings.map((setting) => [setting.key, setting.default]));
}

/** Gelen ayarı tanımlı aralığa ve türe göre doğrular; bilinmeyen alanları atar. */
export function coerceMiniGameSettings(gameId: string, raw: unknown): MiniGameSettings {
  const definition = MINI_GAME_SETTINGS[gameId];
  if (!definition) return {};
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const result: MiniGameSettings = {};
  for (const setting of definition.settings) {
    const value = input[setting.key];
    if (setting.kind === 'toggle') {
      result[setting.key] = typeof value === 'boolean' ? value : setting.default;
      continue;
    }
    if (setting.kind === 'select') {
      const allowed = setting.options?.map((option) => option.value) ?? [];
      result[setting.key] = typeof value === 'string' && allowed.includes(value) ? value : setting.default;
      continue;
    }
    const number = Number(value);
    const fallback = Number(setting.default);
    result[setting.key] = Number.isFinite(number)
      ? Math.min(setting.max ?? number, Math.max(setting.min ?? number, Math.round(number)))
      : fallback;
  }
  return result;
}

export function numberSetting(settings: MiniGameSettings | undefined, key: string, fallback: number): number {
  const value = Number(settings?.[key]);
  return Number.isFinite(value) ? value : fallback;
}

export function booleanSetting(settings: MiniGameSettings | undefined, key: string, fallback: boolean): boolean {
  return typeof settings?.[key] === 'boolean' ? settings[key] as boolean : fallback;
}

export function stringSetting(settings: MiniGameSettings | undefined, key: string, fallback: string): string {
  return typeof settings?.[key] === 'string' ? settings[key] as string : fallback;
}

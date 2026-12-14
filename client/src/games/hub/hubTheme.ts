/**
 * Oyun Merkezi tasarım dili: sıcak koyu zemin, tek bir altın vurgu, ince çizgiler.
 * Mor baskın tema ve ağır gölgeler bilinçli olarak kullanılmaz.
 * Köşe yarıçapları bileşen rolüne göre farklıdır (tutarlı ama tekdüze değil).
 */
export const HUB = {
  bg: '#0B0E13',
  surface: '#121821',
  surfaceRaised: '#171E29',
  hairline: 'rgba(255,255,255,0.09)',
  hairlineStrong: 'rgba(255,255,255,0.16)',
  text: '#EEF0F3',
  muted: '#8F99A8',
  faint: '#5E6877',
  amber: '#F2B84B',
  onAmber: '#2A1B00',
  radius: { hero: 14, card: 10, button: 8, chip: 4, icon: 12 },
  font: {
    black: 'Nunito_900Black',
    extra: 'Nunito_800ExtraBold',
    bold: 'Nunito_700Bold',
    semi: 'Nunito_600SemiBold',
  },
} as const;

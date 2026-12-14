/**
 * Katkıda bulunanlar / kaynak gösterimi. Ayarlar > Sözleşmeler sekmesinde ve
 * logo gösteren her ekranda (Logo Bil) bu bilgi kullanılır.
 */
export interface CreditEntry {
  name: string;
  url: string;
  description: string;
  /** Bu katkının görüldüğü ekranlar. */
  pages: string[];
}

export const CREDITS: CreditEntry[] = [
  {
    name: 'Elbstream Logo API',
    url: 'https://elbstream.com',
    description: 'Logo Bil oyunundaki şirket logoları Elbstream sunucularından yüklenir. Logolar ilgili sahiplerinin mülkiyetindedir ve yalnızca şirketi tanıtmak amacıyla gösterilir.',
    pages: ['Oyun Merkezi > Logo Bil (tanıtım ve oyun ekranı)', 'Ayarlar > Sözleşmeler > Katkıda Bulunanlar'],
  },
];

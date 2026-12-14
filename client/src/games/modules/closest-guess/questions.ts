export interface GuessQuestion {
  id: string;
  text: string;
  answer: number;
  unit: string;
  /** Yıl sorularında hata mutlak (yıl), diğerlerinde oransaldır. */
  kind: 'year' | 'amount';
  note?: string;
}

export const GUESS_QUESTIONS: GuessQuestion[] = [
  { id: 'everest', text: 'Everest Dağı kaç metre yüksekliğindedir?', answer: 8849, unit: 'm', kind: 'amount', note: '2020 ortak Çin-Nepal ölçümü.' },
  { id: 'bones', text: 'Yetişkin bir insanın iskeletinde kaç kemik vardır?', answer: 206, unit: 'kemik', kind: 'amount' },
  { id: 'piano', text: 'Standart bir piyanoda kaç tuş vardır?', answer: 88, unit: 'tuş', kind: 'amount' },
  { id: 'chess', text: 'Bir satranç tahtasında toplam kaç kare vardır?', answer: 64, unit: 'kare', kind: 'amount' },
  { id: 'light', text: 'Işık boşlukta saniyede yaklaşık kaç kilometre yol alır?', answer: 299792, unit: 'km/sn', kind: 'amount' },
  { id: 'burj', text: 'Burj Khalifa kaç metre yüksekliğindedir?', answer: 828, unit: 'm', kind: 'amount' },
  { id: 'un', text: 'Birleşmiş Milletler\'in kaç üye devleti vardır?', answer: 193, unit: 'devlet', kind: 'amount' },
  { id: 'provinces', text: 'Türkiye\'de kaç il vardır?', answer: 81, unit: 'il', kind: 'amount' },
  { id: 'teeth', text: 'Yirmi yaş dişleri dahil, yetişkin bir insanın kaç dişi vardır?', answer: 32, unit: 'diş', kind: 'amount' },
  { id: 'elements', text: 'Periyodik tabloda kaç element vardır?', answer: 118, unit: 'element', kind: 'amount' },
  { id: 'marathon', text: 'Bir maraton koşusu kaç metredir?', answer: 42195, unit: 'm', kind: 'amount' },
  { id: 'earth_circ', text: 'Dünya\'nın ekvator çevresi yaklaşık kaç kilometredir?', answer: 40075, unit: 'km', kind: 'amount' },
  { id: 'moon', text: 'Dünya ile Ay arasındaki ortalama uzaklık yaklaşık kaç kilometredir?', answer: 384400, unit: 'km', kind: 'amount' },
  { id: 'sun', text: 'Dünya ile Güneş arasındaki ortalama uzaklık yaklaşık kaç milyon kilometredir?', answer: 149.6, unit: 'milyon km', kind: 'amount' },
  { id: 'earth_age', text: 'Dünya\'nın yaşı yaklaşık kaç milyar yıldır?', answer: 4.54, unit: 'milyar yıl', kind: 'amount' },
  { id: 'universe_age', text: 'Evrenin yaşı yaklaşık kaç milyar yıldır?', answer: 13.8, unit: 'milyar yıl', kind: 'amount' },
  { id: 'eiffel', text: 'Eyfel Kulesi anten dahil yaklaşık kaç metredir?', answer: 330, unit: 'm', kind: 'amount' },
  { id: 'angel', text: 'Dünyanın en yüksek şelalesi Angel şelalesi kaç metre yüksekliğindedir?', answer: 979, unit: 'm', kind: 'amount' },
  { id: 'istanbul', text: 'İstanbul hangi yılda fethedildi?', answer: 1453, unit: '', kind: 'year' },
  { id: 'malazgirt', text: 'Malazgirt Savaşı hangi yıl yapıldı?', answer: 1071, unit: '', kind: 'year' },
  { id: 'republic', text: 'Türkiye Cumhuriyeti hangi yıl ilan edildi?', answer: 1923, unit: '', kind: 'year' },
  { id: 'canakkale', text: 'Çanakkale Deniz Zaferi hangi yıl kazanıldı?', answer: 1915, unit: '', kind: 'year' },
  { id: 'moonlanding', text: 'İnsan Ay\'a ilk kez hangi yıl ayak bastı?', answer: 1969, unit: '', kind: 'year' },
  { id: 'titanic', text: 'Titanik hangi yıl battı?', answer: 1912, unit: '', kind: 'year' },
  { id: 'berlin', text: 'Berlin Duvarı hangi yıl yıkıldı?', answer: 1989, unit: '', kind: 'year' },
  { id: 'columbus', text: 'Kristof Kolomb Amerika kıtasına hangi yıl ulaştı?', answer: 1492, unit: '', kind: 'year' },
  { id: 'gagarin', text: 'Yuri Gagarin uzaya çıkan ilk insan oldu; hangi yıl?', answer: 1961, unit: '', kind: 'year' },
  { id: 'revolution', text: 'Fransız Devrimi hangi yıl başladı?', answer: 1789, unit: '', kind: 'year' },
  { id: 'bell', text: 'Alexander Graham Bell telefonun patentini hangi yıl aldı?', answer: 1876, unit: '', kind: 'year' },
  { id: 'worldcup', text: 'İlk Dünya Kupası hangi yıl düzenlendi?', answer: 1930, unit: '', kind: 'year' },
];

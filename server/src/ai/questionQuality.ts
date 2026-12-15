import type { Question, QuestionOption } from '@trivia/shared';

/**
 * Soru / şık kalite denetimi (saf fonksiyonlar, ağ ve veritabanı gerektirmez).
 *
 * Amaç: "Türkiye'nin başkenti?" -> "Ankara / 35.968 / Antarctica / Ocean" gibi
 * anlamsız veya alakasız şıklı soruların yayına girmesini engellemek.
 *
 * Önemli sınır: Bu denetim doğru cevabın gerçekten doğru olduğunu KANITLAYAMAZ.
 * Bir sorunun doğruluğu yalnızca güvenilir bir kaynakla veya insan incelemesiyle
 * doğrulanır. Burada yalnızca yapısal ve anlamsal tutarlılık sinyalleri aranır;
 * kuşkulu her soru `pending_review` durumuna alınır, doğru cevap asla otomatik
 * değiştirilmez.
 */

export type IssueSeverity = 'error' | 'warning';

export interface QualityIssue {
  code: string;
  severity: IssueSeverity;
  message: string;
}

export interface QualityReport {
  /** `error` içermiyorsa yayınlanabilir (uyarılar incelemeye önerilir). */
  publishable: boolean;
  issues: QualityIssue[];
}

/** Şık metninin anlamsal türü. */
export type OptionKind =
  | 'year'
  | 'date'
  | 'number'
  | 'percent'
  | 'measure'
  | 'continent'
  | 'ocean'
  | 'planet'
  | 'province'
  | 'country'
  | 'phrase';

const TR_LOCALE = 'tr-TR';

/** Şık eşitliği için: simgeleri (×, ÷, ², π ...) korur, yalnızca büyük/küçük harf ve boşluğu normalize eder. */
export function normalizeOptionText(value: string): string {
  return value.toLocaleLowerCase(TR_LOCALE).replace(/\s+/g, ' ').trim();
}

export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase(TR_LOCALE)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---- Küçük, güvenilir adlandırma sözlükleri (yalnızca tür tespiti için) ----
const CONTINENTS = ['asya', 'avrupa', 'afrika', 'antarktika', 'avustralya', 'okyanusya', 'kuzey amerika', 'guney amerika', 'amerika'];
const OCEANS = ['buyuk okyanus', 'pasifik', 'atlas okyanusu', 'atlantik', 'hint okyanusu', 'arktik okyanusu', 'kuzey buz denizi', 'guney okyanusu', 'okyanus'];
const PLANETS = ['merkur', 'venus', 'dunya', 'mars', 'jupiter', 'saturn', 'uranus', 'neptun', 'gunes', 'ay'];
const PROVINCES = [
  'adana', 'adiyaman', 'afyonkarahisar', 'agri', 'aksaray', 'amasya', 'ankara', 'antalya', 'ardahan', 'artvin', 'aydin', 'balikesir',
  'bartin', 'batman', 'bayburt', 'bilecik', 'bingol', 'bitlis', 'bolu', 'burdur', 'bursa', 'canakkale', 'cankiri', 'corum', 'denizli',
  'diyarbakir', 'duzce', 'edirne', 'elazig', 'erzincan', 'erzurum', 'eskisehir', 'gaziantep', 'giresun', 'gumushane', 'hakkari', 'hatay',
  'igdir', 'isparta', 'istanbul', 'izmir', 'kahramanmaras', 'karabuk', 'karaman', 'kars', 'kastamonu', 'kayseri', 'kilis', 'kirikkale',
  'kirklareli', 'kirsehir', 'kocaeli', 'konya', 'kutahya', 'malatya', 'manisa', 'mardin', 'mersin', 'mugla', 'mus', 'nevsehir', 'nigde',
  'ordu', 'osmaniye', 'rize', 'sakarya', 'samsun', 'sanliurfa', 'siirt', 'sinop', 'sivas', 'sirnak', 'tekirdag', 'tokat', 'trabzon',
  'tunceli', 'usak', 'van', 'yalova', 'yozgat', 'zonguldak',
];
const COUNTRIES = [
  'turkiye', 'almanya', 'fransa', 'italya', 'ispanya', 'portekiz', 'yunanistan', 'bulgaristan', 'romanya', 'rusya', 'ukrayna', 'polonya',
  'ingiltere', 'birlesik krallik', 'irlanda', 'hollanda', 'belcika', 'isvicre', 'avusturya', 'isvec', 'norvec', 'danimarka', 'finlandiya',
  'cin', 'japonya', 'hindistan', 'pakistan', 'iran', 'irak', 'suriye', 'misir', 'suudi arabistan', 'israil', 'kanada', 'meksika', 'brezilya',
  'arjantin', 'sili', 'peru', 'kolombiya', 'avustralya', 'yeni zelanda', 'guney afrika', 'nijerya', 'kenya', 'etiyopya', 'tanzanya',
  'amerika birlesik devletleri', 'abd', 'guney kore', 'kuzey kore', 'endonezya', 'tayland', 'vietnam', 'gurcistan', 'ermenistan', 'azerbaycan',
  'kazakistan', 'ozbekistan', 'macaristan', 'cekya', 'sirbistan', 'hirvatistan', 'kibris', 'lubnan', 'urdun', 'libya', 'tunus', 'cezayir', 'fas',
];

const SETS: Array<[OptionKind, Set<string>]> = [
  ['continent', new Set(CONTINENTS)],
  ['ocean', new Set(OCEANS)],
  ['planet', new Set(PLANETS)],
  ['province', new Set(PROVINCES)],
  ['country', new Set(COUNTRIES)],
];

const MONTHS = /\b(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)\b/;

export function classifyOption(text: string): OptionKind {
  const raw = text.trim();
  const norm = normalizeText(raw);
  if (/^\d{3,4}$/.test(raw) && Number(raw) >= 100 && Number(raw) <= 2100) return 'year';
  if (MONTHS.test(norm) && /\d{3,4}/.test(norm)) return 'date';
  if (/^[-+]?\d+([.,]\d+)*\s*%$|^%\s*\d+/.test(raw)) return 'percent';
  if (/^[-+−]?(\d{1,3}([.\s]\d{3})+|\d+)([,.]\d+)?$/.test(raw) || /^\d+\s*\/\s*\d+$/.test(raw)) return 'number';
  if (/^[-+−]?\d/.test(raw) && /[a-zçğıöşü%°]/i.test(raw)) return 'measure';
  for (const [kind, set] of SETS) {
    if (set.has(norm)) return kind;
  }
  return 'phrase';
}

// ---- Soru metni beklentisi ----
const NUMERIC_QUESTION = /(olasilig|olasilik|kactir|kac|kactir|kaci|kacinci|kac yil|hangi yil|ne kadar|yuzde|yuzolcumu|yukseklig|uzunlug|derinlig|hizi|agirlig|sicaklig|mesafe|toplam|sayisi|rakam|oran|tarihinde|yilinda|hangi tarih|kac sene|yasinda|kac metre|kac km)/;

function questionExpectsNumber(question: string): boolean {
  return NUMERIC_QUESTION.test(normalizeText(question));
}

const FORBIDDEN_FRAGMENTS = [
  /undefined/i, /(?<![\p{L}\p{N}])null(?![\p{L}\p{N}])/iu, /(?<![\p{L}\p{N}])nan(?![\p{L}\p{N}])/iu, /\[object/i, /lorem ipsum/i, /<\/?[a-z][^>]*>/i, /\{\{|\}\}/, /\uFFFD/, /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/,
  /^\s*(a|b|c|d)\s*[):]\s/i, /^se[cç]enek\s*\d*$/i, /^(cevap|yanit)\s*[a-d1-4]?$/i, /^(xxx+|\.{2,}|-+|\?+)$/i,
];

const AMBIGUOUS_OPTIONS = /^(hepsi|hicbiri|yukaridakilerin hepsi|yukaridakilerden hicbiri|hepsi dogru|hicbiri dogru degil|a ve b|b ve c|c ve d|a ve c|b ve d|a ve d|bilinmiyor|hepsi yanlis)$/;

const MOJIBAKE = /[ÃÂ][\u0080-\u00BF¡-ÿ]|â€/;

function balancedBrackets(value: string): boolean {
  let depth = 0;
  for (const ch of value) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}

export interface QualityOptions {
  /** Bu yüzde üzerindeki uzunluk farkı "dengesiz" sayılır. */
  maxLengthRatio?: number;
}

/** Tek bir soru için yapısal + anlamsal kalite denetimi. */
export function assessQuestionQuality(
  q: Pick<Question, 'text' | 'options' | 'correctOptionId'> & Partial<Pick<Question, 'explanation'>>,
  opts: QualityOptions = {},
): QualityReport {
  const issues: QualityIssue[] = [];
  const add = (code: string, severity: IssueSeverity, message: string) => issues.push({ code, severity, message });
  const text = typeof q.text === 'string' ? q.text.trim() : '';
  const options: QuestionOption[] = Array.isArray(q.options) ? q.options : [];

  if (!text) add('Q_EMPTY', 'error', 'Soru metni boş.');
  if (text && MOJIBAKE.test(text)) add('Q_ENCODING', 'error', 'Soru metninde bozuk karakter kodlaması var.');
  if (text && FORBIDDEN_FRAGMENTS.some(re => re.test(text))) add('Q_MALFORMED', 'error', 'Soru metninde geçersiz içerik var.');
  if (text && /\s{2,}/.test(text)) add('Q_SPACING', 'warning', 'Soru metninde çift boşluk var.');
  if (text && !/[?:.…]$|\.\.\.$/.test(text) && !/_{2,}|\.{3}/.test(text)) {
    add('Q_PUNCT', 'warning', 'Soru "?" , ":" veya "." ile bitmiyor ya da boşluk doldurma işareti yok.');
  }
  if (text && !balancedBrackets(text)) add('Q_BRACKETS', 'warning', 'Soru metninde parantezler dengesiz.');

  if (options.length !== 4) {
    add('O_COUNT', 'error', `Tam olarak 4 şık gerekir (bulunan: ${options.length}).`);
    return { publishable: false, issues };
  }

  const texts = options.map(o => (typeof o?.text === 'string' ? o.text.trim() : ''));
  const norms = texts.map(normalizeText);
  const exactNorms = texts.map(normalizeOptionText);

  texts.forEach((t, i) => {
    if (!t) add('O_EMPTY', 'error', `Şık ${i + 1} boş.`);
    else {
      if (FORBIDDEN_FRAGMENTS.some(re => re.test(t))) add('O_MALFORMED', 'error', `Şık ${i + 1} geçersiz içerik taşıyor: "${t}".`);
      if (MOJIBAKE.test(t)) add('O_ENCODING', 'error', `Şık ${i + 1} bozuk karakter kodlaması içeriyor.`);
      if (t.length > 90) add('O_TOO_LONG', 'warning', `Şık ${i + 1} çok uzun (${t.length} karakter).`);
      if (/\s{2,}/.test(t) || t !== options[i].text) add('O_SPACING', 'warning', `Şık ${i + 1} boşluk hatası içeriyor.`);
      if (!balancedBrackets(t)) add('O_BRACKETS', 'warning', `Şık ${i + 1} parantezleri dengesiz.`);
      if (AMBIGUOUS_OPTIONS.test(normalizeText(t))) add('O_AMBIGUOUS', 'error', `Şık "${t}" belirsiz ("hepsi/hiçbiri" türü) ve yasak.`);
    }
  });

  if (new Set(exactNorms).size !== exactNorms.length) add('O_DUPLICATE', 'error', 'Şıklar birbirinin aynı veya yalnızca yazım biçimi farklı.');

  const ids = options.map(o => o.id);
  if (new Set(ids).size !== ids.length) add('O_ID_DUP', 'error', 'Şık kimlikleri benzersiz değil.');
  if (!ids.includes(q.correctOptionId)) add('A_MISSING', 'error', 'Doğru cevap kimliği şıklar arasında yok.');

  // Doğru cevabın soru metninde aynen geçmesi ipucu verir.
  const qNorm = normalizeText(text);
  const correctIdx = ids.indexOf(q.correctOptionId);
  if (correctIdx >= 0 && norms[correctIdx].length >= 4 && norms.every(Boolean)) {
    const hits = norms.filter(n => n.length >= 4 && qNorm.includes(n)).length;
    if (hits === 1 && qNorm.includes(norms[correctIdx])) add('A_LEAK', 'warning', 'Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).');
  }

  // ---- Anlamsal tutarlılık ----
  const kinds = texts.map(classifyOption);
  const numericKinds = new Set<OptionKind>(['year', 'date', 'number', 'percent', 'measure']);
  const pureKinds = new Set<OptionKind>(['year', 'date', 'number', 'percent']);
  const expectsNumber = questionExpectsNumber(text);
  const numericCount = kinds.filter(k => numericKinds.has(k)).length;
  const pureCount = kinds.filter(k => pureKinds.has(k)).length;
  // "Stüdyo hangisi? 1054 / Studio Ghibli / 1986 / 53" gibi saf sayıların metin şıklarla karışması.
  if (pureCount > 0 && pureCount < 4) {
    add('S_MIXED_NUMERIC', expectsNumber ? 'warning' : 'error', 'Saf sayı şıkları metin şıklarla karışmış (anlamsal tür tutarsız).');
  }
  if (numericCount === 4) {
    const hasDate = kinds.includes('date');
    if (hasDate && kinds.some(k => k !== 'date')) add('S_MIXED_NUMERIC', 'warning', 'Tarih ve sayı şıkları karışmış.');
    if (!expectsNumber && !/\d/.test(text)) {
      add('S_UNEXPECTED_NUMERIC', 'warning', 'Soru sayısal cevap beklemiyor gibi görünüyor, ancak tüm şıklar sayı.');
    }
  }
  if (numericCount === 0 && expectsNumber && /^(kac|hangi yil)/.test(qNorm)) {
    add('S_EXPECTED_NUMERIC', 'warning', 'Soru sayısal cevap bekliyor ancak şıklar sayı içermiyor.');
  }
  if (texts.some(t => /^\d+[.,]\d{3}$/.test(t)) && !expectsNumber) {
    add('S_RANDOM_NUMBER', 'error', 'Soru sayı sormuyor ancak şıklardan biri rastgele sayı gibi görünüyor.');
  }

  // Bir ad birden çok sözlükte olabilir (ör. Avustralya hem kıta hem ülke): ortak tür aranır.
  const norm4 = texts.map(normalizeText);
  const kindSets = norm4.map(n => SETS.filter(([, set]) => set.has(n)).map(([kind]) => kind));
  const knownSets = kindSets.filter(k => k.length > 0);
  if (knownSets.length >= 2) {
    const common = knownSets.reduce((acc, cur) => acc.filter(k => cur.includes(k)));
    if (common.length === 0) {
      const flat = new Set(knownSets.flat());
      const onlyPlaceMix = [...flat].every(k => k === 'province' || k === 'country');
      add('S_MIXED_CATEGORY', onlyPlaceMix ? 'warning' : 'error', `Şıklar farklı anlamsal kategorilerde: ${[...flat].join(', ')}.`);
    } else if (knownSets.length < 4) {
      add('S_PARTIAL_CATEGORY', 'warning', 'Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.');
    }
  }

  // ---- Uzunluk dengesi ----
  const lengths = texts.map(t => t.length);
  const max = Math.max(...lengths);
  const min = Math.min(...lengths);
  const ratioLimit = opts.maxLengthRatio ?? 3.5;
  if (min > 0 && max / min > ratioLimit && max - min > 14) {
    add('L_UNBALANCED', 'warning', `Şık uzunlukları dengesiz (${min}-${max} karakter).`);
  }
  if (correctIdx >= 0 && max - min > 12) {
    const c = lengths[correctIdx];
    const others = lengths.filter((_, i) => i !== correctIdx);
    if (c > Math.max(...others) * 1.8 || c * 1.8 < Math.min(...others)) {
      add('L_CORRECT_STANDS_OUT', 'warning', 'Doğru cevap uzunluğu nedeniyle belli oluyor.');
    }
  }

  if (q.explanation !== undefined && (!q.explanation || q.explanation.trim().length < 10)) {
    add('E_MISSING', 'error', 'Açıklama eksik veya çok kısa.');
  }

  return { publishable: !issues.some(i => i.severity === 'error'), issues };
}

// ---- Toplu (veri tabanı düzeyinde) denetim ----
export interface BankFinding {
  id: string;
  text: string;
  correctAnswer: string;
  options: string[];
  issues: QualityIssue[];
}

export interface BankAudit {
  total: number;
  passed: number;
  failed: number;
  warningOnly: number;
  findings: BankFinding[];
  issueCounts: Record<string, number>;
  overusedDistractors: Array<{ option: string; count: number }>;
  duplicateQuestions: Array<{ ids: string[]; text: string }>;
  /** İki soru arasında aynı 3 çeldirici setinin tekrarı. */
  repeatedDistractorSets: Array<{ ids: string[]; set: string[] }>;
  correctPositionCounts: Record<string, number>;
  /** Doğru cevabın uzunluğuyla öne çıktığı (tahmin edilebilir) sorular. */
  lengthBiasedQuestions: Array<{
    id: string;
    text: string;
    correctAnswer: string;
    correctLength: number;
    longestOtherLength: number;
  }>;
}

export function auditQuestionBank(
  questions: Array<Pick<Question, 'id' | 'text' | 'options' | 'correctOptionId'> & Partial<Pick<Question, 'explanation'>>>,
  overuseThreshold = 6,
): BankAudit {
  const findings: BankFinding[] = [];
  const issueCounts: Record<string, number> = {};
  const byText = new Map<string, string[]>();
  const distractorUse = new Map<string, { label: string; ids: Set<string> }>();
  const setUse = new Map<string, { ids: string[]; set: string[] }>();
  const correctPositionCounts: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
  const lengthBiasedQuestions: BankAudit['lengthBiasedQuestions'] = [];
  let passed = 0;
  let warningOnly = 0;

  for (const q of questions) {
    const report = assessQuestionQuality(q);
    const options = Array.isArray(q.options) ? q.options : [];
    const correct = options.find(o => o.id === q.correctOptionId)?.text ?? '';
    const pos = options.findIndex(o => o.id === q.correctOptionId);
    if (pos >= 0 && !String(q.id).startsWith('rich:')) correctPositionCounts['abcd'[pos]] = (correctPositionCounts['abcd'[pos]] ?? 0) + 1;

    // Uzunluk yanlılığı: doğru cevap diğerlerinden belirgin biçimde uzunsa
    // oyuncu içeriği bilmeden en uzun şıkkı seçerek doğruyu bulabilir.
    const correctText = String(correct || '').trim();
    const otherLengths = options
      .filter(o => o.id !== q.correctOptionId)
      .map(o => String(o.text || '').trim().length);
    if (correctText && otherLengths.length > 0) {
      const longestOtherLength = Math.max(...otherLengths);
      const correctLength = correctText.length;
      if (correctLength > longestOtherLength * 1.25 && correctLength - longestOtherLength >= 10) {
        lengthBiasedQuestions.push({
          id: q.id,
          text: q.text,
          correctAnswer: correctText,
          correctLength,
          longestOtherLength,
        });
      }
    }

    const sig = normalizeText(q.text ?? '');
    if (sig) byText.set(sig, [...(byText.get(sig) ?? []), q.id]);

    const wrong = options.filter(o => o.id !== q.correctOptionId).map(o => o.text);
    for (const w of wrong) {
      const key = normalizeText(w);
      if (!key) continue;
      const entry = distractorUse.get(key) ?? { label: w, ids: new Set<string>() };
      entry.ids.add(q.id);
      distractorUse.set(key, entry);
    }
    if (wrong.length === 3) {
      const key = wrong.map(normalizeText).sort().join('|');
      const entry = setUse.get(key) ?? { ids: [], set: [...wrong].sort() };
      entry.ids.push(q.id);
      setUse.set(key, entry);
    }

    if (report.issues.length) {
      for (const i of report.issues) issueCounts[i.code] = (issueCounts[i.code] ?? 0) + 1;
      findings.push({ id: q.id, text: q.text, correctAnswer: correct, options: options.map(o => o.text), issues: report.issues });
    }
    if (report.publishable) {
      passed++;
      if (report.issues.length) warningOnly++;
    }
  }

  const duplicateQuestions = [...byText.entries()].filter(([, ids]) => ids.length > 1).map(([text, ids]) => ({ ids, text }));
  const overusedDistractors = [...distractorUse.values()]
    .filter(v => v.ids.size >= overuseThreshold)
    .map(v => ({ option: v.label, count: v.ids.size }))
    .sort((a, b) => b.count - a.count);
  const repeatedDistractorSets = [...setUse.values()].filter(v => v.ids.length > 1);

  return {
    total: questions.length,
    passed,
    failed: questions.length - passed,
    warningOnly,
    findings,
    issueCounts,
    overusedDistractors,
    duplicateQuestions,
    repeatedDistractorSets,
    correctPositionCounts,
    lengthBiasedQuestions,
  };
}

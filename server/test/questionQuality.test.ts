import { assessQuestionQuality, auditQuestionBank, classifyOption } from '../src/ai/questionQuality';
import { validateQuestion } from '../src/ai/questionValidator';
import { importQuestionsFromJson } from '../src/utils/questionImporter';
import { DatabaseAdapter } from '../src/db/prismaClient';

const opts = (...t: string[]) => t.map((text, i) => ({ id: `opt_${'abcd'[i]}`, text }));

describe('Question quality gate', () => {
  it('accepts the good examples from the product brief', () => {
    expect(assessQuestionQuality({ text: "Türkiye'nin başkenti neresidir?", options: opts('İstanbul', 'Ankara', 'İzmir', 'Bursa'), correctOptionId: 'opt_b' }).publishable).toBe(true);
    expect(assessQuestionQuality({ text: 'Güneş Sistemi\'nin en büyük gezegeni hangisidir?', options: opts('Satürn', 'Jüpiter', 'Neptün', 'Uranüs'), correctOptionId: 'opt_b' }).publishable).toBe(true);
  });

  it('rejects the nonsensical distractor example from the brief', () => {
    const r = assessQuestionQuality({ text: "Türkiye'nin başkenti neresidir?", options: opts('Ankara', '35.968', 'Antarctica', 'Ocean'), correctOptionId: 'opt_a' });
    expect(r.publishable).toBe(false);
    expect(r.issues.map(i => i.code)).toEqual(expect.arrayContaining(['S_RANDOM_NUMBER']));
  });

  it('rejects numbers mixed with names when the question is not numeric (real live pattern)', () => {
    const r = assessQuestionQuality({ text: '"Tetris" oyununun temel amacı nedir?', options: opts('25', 'Türkan Şoray', 'Christopher Nolan', 'Blokları dizmek'), correctOptionId: 'opt_d' });
    expect(r.issues.some(i => i.code === 'S_MIXED_NUMERIC' && i.severity === 'error')).toBe(true);
  });

  it('rejects mixed semantic categories (continent vs ocean vs city)', () => {
    const r = assessQuestionQuality({ text: 'Aşağıdakilerden hangisi bir şehirdir?', options: opts('Ankara', 'Antarktika', 'Pasifik', 'Venüs'), correctOptionId: 'opt_a' });
    expect(r.issues.some(i => i.code === 'S_MIXED_CATEGORY' && i.severity === 'error')).toBe(true);
  });

  it('does not flag legitimate numeric, year, formula or abbreviation options', () => {
    expect(assessQuestionQuality({ text: 'Cumhuriyet kaç yılında ilan edildi?', options: opts('1920', '1923', '1919', '1938'), correctOptionId: 'opt_b' }).publishable).toBe(true);
    expect(assessQuestionQuality({ text: 'İnsanda dişi bireyin eşey kromozomları nasıldır?', options: opts('XX', 'XY', 'YY', 'XO'), correctOptionId: 'opt_a' }).publishable).toBe(true);
    expect(assessQuestionQuality({ text: 'Dairenin alan formülü hangisidir?', options: opts('πr²', '2πr', 'πd', 'r²'), correctOptionId: 'opt_a' }).publishable).toBe(true);
    expect(assessQuestionQuality({ text: "Yüzüklerin Efendisi'nin yazarı kimdir?", options: opts('J. R. R. Tolkien', 'C. S. Lewis', 'Terry Pratchett', 'Ursula K. Le Guin'), correctOptionId: 'opt_a' }).publishable).toBe(true);
    expect(assessQuestionQuality({ text: 'Kanguru doğal olarak hangi kıtada yaşar?', options: opts('Asya', 'Afrika', 'Güney Amerika', 'Avustralya'), correctOptionId: 'opt_d' }).publishable).toBe(true);
  });

  it('rejects malformed content, ambiguity and duplicates', () => {
    expect(assessQuestionQuality({ text: 'Soru metni burada mı?', options: opts('undefined', 'Ankara', 'İzmir', 'Bursa'), correctOptionId: 'opt_b' }).publishable).toBe(false);
    expect(assessQuestionQuality({ text: 'Soru metni burada mı?', options: opts('Ankara', 'Hepsi', 'İzmir', 'Bursa'), correctOptionId: 'opt_a' }).publishable).toBe(false);
    expect(assessQuestionQuality({ text: 'Soru metni burada mı?', options: opts('Ankara', 'ankara', 'İzmir', 'Bursa'), correctOptionId: 'opt_a' }).publishable).toBe(false);
  });

  it('flags a correct answer that stands out by length as a warning only', () => {
    const r = assessQuestionQuality({ text: 'Bu bir deneme sorusudur, doğru mu?', options: opts('Ay', 'Güneş', 'Mars', 'Dünyanın tek doğal uydusu olan gök cismi'), correctOptionId: 'opt_d' });
    expect(r.issues.some(i => i.code === 'L_CORRECT_STANDS_OUT')).toBe(true);
    expect(r.publishable).toBe(true);
  });

  it('classifies option kinds', () => {
    expect(classifyOption('1923')).toBe('year');
    expect(classifyOption('35.968')).toBe('number');
    expect(classifyOption('Ankara')).toBe('province');
    expect(classifyOption('Pasifik')).toBe('ocean');
  });

  it('audits a bank: duplicates, repeated distractor sets, overuse', () => {
    const q = (id: string, text: string, o: string[]) => ({ id, text, options: opts(...o), correctOptionId: 'opt_a', explanation: 'Açıklama metni yeterince uzun.' });
    const audit = auditQuestionBank([
      q('1', 'Birinci soru burada mı?', ['A1', 'X', 'Y', 'Z']),
      q('2', 'Birinci soru burada mı?', ['A2', 'X', 'Y', 'Z']),
      q('3', 'Üçüncü soru nedir ki?', ['A3', 'Fransa', 'İtalya', 'İspanya']),
    ], 2);
    expect(audit.duplicateQuestions).toHaveLength(1);
    expect(audit.repeatedDistractorSets).toHaveLength(1);
    expect(audit.overusedDistractors.map(d => d.option)).toEqual(expect.arrayContaining(['X', 'Y', 'Z']));
  });

  it('validateQuestion (production gate) rejects the live pattern', () => {
    const db = new DatabaseAdapter();
    const res = validateQuestion({
      categoryId: 'general_culture', difficulty: 'easy', language: 'tr',
      text: 'Hamur mayalanmasını sağlayan canlı nedir?', options: opts('180', 'Led Zeppelin', 'Maya', 'Artemis'), correctOptionId: 'opt_c',
      explanation: 'Maya mantarı hamuru kabartır.',
    }, db);
    expect(res.isValid).toBe(false);
    expect(res.errors.some(e => e.includes('Check 11'))).toBe(true);
  });

  it('importer never publishes a failing question and never guesses the answer', () => {
    const db = new DatabaseAdapter();
    const result = importQuestionsFromJson([
      { text: 'Otomobilde lastik basıncı düşükse ne olur?', category: 'general_culture', options: ['53', 'Hareket bulanıklığı', 'Laktik asit bakterileri', 'Yakıt tüketimi artar'], correctAnswerIndex: 3, explanation: 'Düşük basınç yuvarlanma direncini artırır.' },
      { text: 'Türkiye’nin başkenti neresidir?', category: 'geography', options: ['İstanbul', 'Ankara', 'İzmir', 'Bursa'], explanation: 'Doğru cevap belirtilmemiş örnek.' },
      { text: 'Hangi şehir Türkiye’nin başkentidir gerçekten?', category: 'geography', options: ['İstanbul', 'Ankara', 'İzmir', 'Bursa'], correctAnswerIndex: 1, explanation: 'Ankara başkenttir ve 1923 te ilan edildi.' },
    ], db, 'test', true);
    const byText = (t: string) => result.questions.find(q => q.text.startsWith(t));
    expect(byText('Otomobilde')?.reviewStatus).toBe('pending_review');
    expect(byText('Türkiye’nin başkenti')?.reviewStatus).toBe('pending_review');
    expect(byText('Hangi şehir')?.reviewStatus).toBe('published');
  });
});

describe('Answer length bias audit', () => {
  const optsFor = (...t: string[]) => t.map((text, i) => ({ id: `opt_${'abcd'[i]}`, text }));
  const bank = (correctId: string, options: string[], text = 'Bu bir deneme sorusudur, doğru mu?') => ({
    id: 'q1', text, options: optsFor(...options), correctOptionId: correctId,
    explanation: 'Açıklama metni yeterince uzundur.',
  });

  it('flags a question whose correct answer is noticeably longer than the rest', () => {
    const audit = auditQuestionBank([
      bank('opt_d', ['Ay', 'Güneş', 'Mars', 'Dünyanın tek doğal uydusu olan ve gece gökyüzünde parlayan gök cismi']),
    ]);
    expect(audit.lengthBiasedQuestions).toHaveLength(1);
    expect(audit.lengthBiasedQuestions[0].correctLength).toBeGreaterThan(
      audit.lengthBiasedQuestions[0].longestOtherLength
    );
  });

  it('does not flag balanced options', () => {
    const audit = auditQuestionBank([
      bank('opt_b', ['İstanbul', 'Ankara', 'İzmir', 'Bursa']),
    ]);
    expect(audit.lengthBiasedQuestions).toHaveLength(0);
  });
});

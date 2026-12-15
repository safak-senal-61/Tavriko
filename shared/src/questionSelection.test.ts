import { isAnswerLengthBiased, preferBalancedAnswerLengths, uniqueQuestions } from './questionSelection';

describe('unique quiz questions', () => {
  it('drops aliases, duplicate IDs, and equivalent Turkish prompts', () => {
    const first = { id: 'q1', text: 'İSTİKLAL MARŞI’NIN şairi kimdir?' };
    const next = { id: 'q2', text: 'Ankara hangi bölgededir?' };
    expect(uniqueQuestions([
      first,
      { id: 'q1_cycle_1', text: "İstiklal Marşı'nın  şairi kimdir !" },
      { id: 'q1', text: 'A different prompt with the same ID' },
      next,
    ], 10)).toEqual([first, next]);
  });

  it('keeps mathematical signs that change the meaning of a question', () => {
    expect(uniqueQuestions([
      { id: 'pos', text: '5 + 3 kaçtır?' },
      { id: 'neg', text: '-5 + 3 kaçtır?' },
    ])).toHaveLength(2);
  });

  it('ignores punctuation at the end but keeps punctuation within the prompt', () => {
    const first = { id: 'q1', text: 'Dur! Sonra ne oldu?...… ' };
    const distinct = { id: 'q2', text: 'Dur. Sonra ne oldu?' };
    expect(uniqueQuestions([
      first,
      { id: 'alias', text: 'Dur! Sonra ne oldu?' },
      { id: 'blank', text: '...!?…' },
      distinct,
    ])).toEqual([first, distinct]);
  });
});

describe('answer length bias', () => {
  const option = (id: string, text: string) => ({ id, text });

  it('flags questions where the correct answer is clearly the longest', () => {
    expect(isAnswerLengthBiased({
      options: [
        option('a', 'Kızılırmak Nehri'),
        option('b', 'Fırat'),
        option('c', 'Sakarya'),
        option('d', 'Yeşilırmak'),
      ],
      correctOptionId: 'a',
    })).toBe(true);
  });

  it('accepts balanced options even when the correct one is slightly longer', () => {
    expect(isAnswerLengthBiased({
      options: [
        option('a', 'Kızılırmak'),
        option('b', 'Fırat Nehri'),
        option('c', 'Sakarya'),
        option('d', 'Yeşilırmak'),
      ],
      correctOptionId: 'a',
    })).toBe(false);
  });

  it('drops biased questions while enough balanced ones remain', () => {
    const biased = {
      id: 'biased',
      options: [option('a', 'Çok uzun doğru cevap burada'), option('b', 'Kısa'), option('c', 'Kısa 2'), option('d', 'Kısa 3')],
      correctOptionId: 'a',
    };
    const safe = {
      id: 'safe',
      options: [option('a', 'Ankara'), option('b', 'İzmir'), option('c', 'Bursa'), option('d', 'Adana')],
      correctOptionId: 'a',
    };
    expect(preferBalancedAnswerLengths([biased, safe], 1)).toEqual([safe]);
    expect(preferBalancedAnswerLengths([biased], 1)).toEqual([biased]);
  });
});

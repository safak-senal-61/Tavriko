/** A quiz must not repeat either a question record or the prompt shown to the player. */
export declare function uniqueQuestions<T extends {
    id: string;
    text: string;
}>(candidates: Iterable<T>, limit?: number): T[];
/**
 * Doğru cevap yalnızca uzun olduğu için tahmin edilebiliyor mu?
 *
 * Oyuncular içeriği bilmese bile "en uzun şık doğrudur" stratejisiyle doğruyu
 * bulabiliyordu. Burada doğru cevap, diğer şıkların en uzunundan belirgin
 * biçimde uzunsa soru yanlı kabul edilir ve oyun havuzunda geri plana atılır.
 */
export declare function isAnswerLengthBiased(question: {
    options?: Array<{
        id: string;
        text: string;
    }>;
    correctOptionId?: string;
}, options?: {
    ratio?: number;
    minGap?: number;
}): boolean;
/** Yanlı soruları, yeterli sayıda dengeli soru varsa havuzdan çıkarır. */
export declare function preferBalancedAnswerLengths<T extends {
    options?: Array<{
        id: string;
        text: string;
    }>;
    correctOptionId?: string;
}>(candidates: T[], needed: number): T[];

/** A quiz must not repeat either a question record or the prompt shown to the player. */
export declare function uniqueQuestions<T extends {
    id: string;
    text: string;
}>(candidates: Iterable<T>, limit?: number): T[];

/**
 * Doğru cevap yalnızca uzun olduğu için tahmin edilebiliyor mu?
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

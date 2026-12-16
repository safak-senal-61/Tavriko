"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uniqueQuestions = uniqueQuestions;
exports.isAnswerLengthBiased = isAnswerLengthBiased;
exports.preferBalancedAnswerLengths = preferBalancedAnswerLengths;
/** A quiz must not repeat either a question record or the prompt shown to the player. */
function uniqueQuestions(candidates, limit = Infinity) {
    const ids = new Set();
    const prompts = new Set();
    const result = [];
    for (const question of candidates) {
        if (result.length >= limit)
            break;
        const normalized = question.text
            .normalize('NFC')
            .toLocaleLowerCase('tr')
            .replace(/[’‘]/g, "'")
            .replace(/[“”]/g, '"')
            .replace(/\s+/gu, ' ')
            .trim();
        let end = normalized.length;
        while (end > 0 && '.!?…'.includes(normalized.charAt(end - 1)))
            end--;
        const prompt = normalized.slice(0, end).trimEnd();
        if (!prompt || ids.has(question.id) || prompts.has(prompt))
            continue;
        ids.add(question.id);
        prompts.add(prompt);
        result.push(question);
    }
    return result;
}
/**
 * Doğru cevap yalnızca uzun olduğu için tahmin edilebiliyor mu?
 *
 * Oyuncular içeriği bilmese bile "en uzun şık doğrudur" stratejisiyle doğruyu
 * bulabiliyordu. Burada doğru cevap, diğer şıkların en uzunundan belirgin
 * biçimde uzunsa soru yanlı kabul edilir ve oyun havuzunda geri plana atılır.
 */
function isAnswerLengthBiased(question, options = {}) {
    const list = Array.isArray(question.options) ? question.options : [];
    const correct = list.find((opt) => opt.id === question.correctOptionId);
    if (!correct || list.length < 2)
        return false;
    const correctLength = String(correct.text || '').trim().length;
    const otherLengths = list
        .filter((opt) => opt.id !== question.correctOptionId)
        .map((opt) => String(opt.text || '').trim().length);
    if (!correctLength || otherLengths.length === 0)
        return false;
    const longestOther = Math.max(...otherLengths);
    const ratio = options.ratio ?? 1.3;
    const minGap = options.minGap ?? 5;
    return correctLength > longestOther * ratio && correctLength - longestOther >= minGap;
}
/** Yanlı soruları, yeterli sayıda dengeli soru varsa havuzdan çıkarır. */
function preferBalancedAnswerLengths(candidates, needed) {
    const balanced = candidates.filter((q) => !isAnswerLengthBiased(q));
    return balanced.length >= Math.max(1, needed) ? balanced : candidates;
}

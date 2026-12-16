"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CUSTOM_ROOM_DEFAULTS = exports.CUSTOM_ROOM_LIMITS = void 0;
exports.coerceCustomRoomSettings = coerceCustomRoomSettings;
exports.clampRoomSetting = clampRoomSetting;
/**
 * Tavriko oda kuralları için tek doğruluk kaynağı.
 *
 * İstemci yalnızca bu aralıklardaki değerleri gösterir; Worker ise gelen her
 * yamayı burada yeniden doğrular. Böylece arayüz gizlense bile yetkisiz veya
 * geçersiz bir ayar sunucuya yazılamaz.
 */
exports.CUSTOM_ROOM_LIMITS = {
    maxPlayers: { min: 2, max: 8 },
    minPlayers: { min: 2, max: 8 },
    totalRounds: { min: 1, max: 40 },
    questionTimeSec: { min: 5, max: 180 },
    autoStartSec: { min: 0, max: 300 },
    wrongPenaltyPoints: { min: 0, max: 100 },
};
exports.CUSTOM_ROOM_DEFAULTS = {
    maxPlayers: 4,
    minPlayers: 2,
    totalRounds: 7,
    questionTimeSec: 20,
    difficulty: 'mixed',
    penaltyForWrong: true,
    readyRequired: false,
    autoStartSec: 0,
    streakBonus: true,
    lastRoundDouble: false,
    wrongPenaltyPoints: 50,
    tieBreaker: 'response_time',
    noRepeatQuestions: true,
};
const isRecord = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
function integerIn(value, min, max) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < min || number > max)
        return null;
    return number;
}
function booleanOr(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
}
/**
 * Eksik alanları mevcut oda ayarlarıyla tamamlar, bilinen alanları tipli ve
 * aralıklı hale getirir. Geçersiz bir değer sessizce yutulmaz; `error` döner.
 */
function coerceCustomRoomSettings(raw, base) {
    const input = isRecord(raw) ? raw : {};
    const settings = {
        ...exports.CUSTOM_ROOM_DEFAULTS,
        ...base,
    };
    if (input.maxPlayers !== undefined || base?.maxPlayers === undefined) {
        const value = integerIn(input.maxPlayers ?? settings.maxPlayers, exports.CUSTOM_ROOM_LIMITS.maxPlayers.min, exports.CUSTOM_ROOM_LIMITS.maxPlayers.max);
        if (value === null)
            return { settings, error: 'Oyuncu sayısı 2 ile 8 arasında olmalı' };
        settings.maxPlayers = value;
    }
    if (input.minPlayers !== undefined || settings.minPlayers === undefined) {
        const value = integerIn(input.minPlayers ?? settings.minPlayers ?? exports.CUSTOM_ROOM_DEFAULTS.minPlayers, exports.CUSTOM_ROOM_LIMITS.minPlayers.min, exports.CUSTOM_ROOM_LIMITS.minPlayers.max);
        if (value === null)
            return { settings, error: 'En az oyuncu sayısı 2 ile 8 arasında olmalı' };
        settings.minPlayers = value;
    }
    if ((settings.minPlayers ?? 2) > settings.maxPlayers) {
        return { settings, error: 'En az oyuncu sayısı, maksimum oyuncu sayısından büyük olamaz' };
    }
    if (input.totalRounds !== undefined || base?.totalRounds === undefined) {
        const value = integerIn(input.totalRounds ?? settings.totalRounds, exports.CUSTOM_ROOM_LIMITS.totalRounds.min, exports.CUSTOM_ROOM_LIMITS.totalRounds.max);
        if (value === null)
            return { settings, error: 'Soru sayısı 1 ile 40 arasında olmalı' };
        settings.totalRounds = value;
    }
    if (input.questionTimeSec !== undefined || base?.questionTimeSec === undefined) {
        const value = integerIn(input.questionTimeSec ?? settings.questionTimeSec, exports.CUSTOM_ROOM_LIMITS.questionTimeSec.min, exports.CUSTOM_ROOM_LIMITS.questionTimeSec.max);
        if (value === null)
            return { settings, error: 'Soru süresi 5 ile 180 saniye arasında olmalı' };
        settings.questionTimeSec = value;
    }
    if (input.difficulty !== undefined) {
        const allowed = ['easy', 'medium', 'hard', 'expert', 'mixed'];
        if (typeof input.difficulty !== 'string' || !allowed.includes(input.difficulty)) {
            return { settings, error: 'Geçersiz zorluk seviyesi' };
        }
        settings.difficulty = input.difficulty;
    }
    if (input.readyRequired !== undefined)
        settings.readyRequired = booleanOr(input.readyRequired, false);
    if (input.streakBonus !== undefined)
        settings.streakBonus = booleanOr(input.streakBonus, true);
    if (input.lastRoundDouble !== undefined)
        settings.lastRoundDouble = booleanOr(input.lastRoundDouble, false);
    if (input.noRepeatQuestions !== undefined)
        settings.noRepeatQuestions = booleanOr(input.noRepeatQuestions, true);
    if (input.mixedCategories !== undefined)
        settings.mixedCategories = booleanOr(input.mixedCategories, false);
    if (input.autoStartSec !== undefined) {
        const value = integerIn(input.autoStartSec, exports.CUSTOM_ROOM_LIMITS.autoStartSec.min, exports.CUSTOM_ROOM_LIMITS.autoStartSec.max);
        if (value === null)
            return { settings, error: 'Otomatik başlatma süresi 0 ile 300 saniye arasında olmalı' };
        settings.autoStartSec = value;
    }
    if (input.tieBreaker !== undefined) {
        if (input.tieBreaker !== 'response_time' && input.tieBreaker !== 'correct_answers') {
            return { settings, error: 'Geçersiz beraberlik kuralı' };
        }
        settings.tieBreaker = input.tieBreaker;
    }
    if (input.wrongPenaltyPoints !== undefined) {
        const value = integerIn(input.wrongPenaltyPoints, exports.CUSTOM_ROOM_LIMITS.wrongPenaltyPoints.min, exports.CUSTOM_ROOM_LIMITS.wrongPenaltyPoints.max);
        if (value === null)
            return { settings, error: 'Yanlış cevap cezası 0 ile 100 puan arasında olmalı' };
        settings.wrongPenaltyPoints = value;
        settings.penaltyForWrong = value > 0;
    }
    else if (input.penaltyForWrong !== undefined) {
        settings.penaltyForWrong = booleanOr(input.penaltyForWrong, true);
        if (!settings.penaltyForWrong)
            settings.wrongPenaltyPoints = 0;
        else if (!settings.wrongPenaltyPoints)
            settings.wrongPenaltyPoints = 50;
    }
    if (Array.isArray(input.categories)) {
        const categories = input.categories
            .filter((value) => typeof value === 'string' && value.length > 0)
            .slice(0, 8);
        if (categories.length)
            settings.categories = categories;
    }
    if (input.subCategory !== undefined) {
        settings.subCategory = typeof input.subCategory === 'string' && input.subCategory
            ? input.subCategory.slice(0, 64)
            : undefined;
    }
    if (input.privacy === 'public' || input.privacy === 'private')
        settings.privacy = input.privacy;
    if (input.hasPassword !== undefined)
        settings.hasPassword = booleanOr(input.hasPassword, false);
    if (input.password !== undefined) {
        settings.password = typeof input.password === 'string' && input.password
            ? input.password.slice(0, 8)
            : undefined;
    }
    if (settings.hasPassword === false)
        settings.password = undefined;
    return { settings };
}
/** İstemcide de aynı aralıkları göstermek için kısa yardımcı. */
function clampRoomSetting(key, value) {
    const limit = exports.CUSTOM_ROOM_LIMITS[key];
    return Math.min(limit.max, Math.max(limit.min, Math.trunc(value)));
}

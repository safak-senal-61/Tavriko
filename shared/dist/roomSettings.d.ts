import type { CustomRoomSettings, DifficultyLevel } from './types';
/**
 * Tavriko oda kuralları için tek doğruluk kaynağı.
 *
 * İstemci yalnızca bu aralıklardaki değerleri gösterir; Worker ise gelen her
 * yamayı burada yeniden doğrular. Böylece arayüz gizlense bile yetkisiz veya
 * geçersiz bir ayar sunucuya yazılamaz.
 */
export declare const CUSTOM_ROOM_LIMITS: {
    readonly maxPlayers: {
        readonly min: 2;
        readonly max: 8;
    };
    readonly minPlayers: {
        readonly min: 2;
        readonly max: 8;
    };
    readonly totalRounds: {
        readonly min: 1;
        readonly max: 40;
    };
    readonly questionTimeSec: {
        readonly min: 5;
        readonly max: 180;
    };
    readonly autoStartSec: {
        readonly min: 0;
        readonly max: 300;
    };
    readonly wrongPenaltyPoints: {
        readonly min: 0;
        readonly max: 100;
    };
};
export declare const CUSTOM_ROOM_DEFAULTS: {
    maxPlayers: number;
    minPlayers: number;
    totalRounds: number;
    questionTimeSec: number;
    difficulty: DifficultyLevel | "mixed";
    penaltyForWrong: boolean;
    readyRequired: boolean;
    autoStartSec: number;
    streakBonus: boolean;
    lastRoundDouble: boolean;
    wrongPenaltyPoints: number;
    tieBreaker: "response_time" | "correct_answers";
    noRepeatQuestions: boolean;
};
export type RoomSettingsResult = {
    settings: CustomRoomSettings;
    error?: string;
};
/**
 * Eksik alanları mevcut oda ayarlarıyla tamamlar, bilinen alanları tipli ve
 * aralıklı hale getirir. Geçersiz bir değer sessizce yutulmaz; `error` döner.
 */
export declare function coerceCustomRoomSettings(raw: unknown, base?: Partial<CustomRoomSettings>): RoomSettingsResult;
/** İstemcide de aynı aralıkları göstermek için kısa yardımcı. */
export declare function clampRoomSetting(key: keyof typeof CUSTOM_ROOM_LIMITS, value: number): number;

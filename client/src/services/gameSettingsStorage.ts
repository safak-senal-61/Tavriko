import AsyncStorage from '@react-native-async-storage/async-storage';
import { coerceCustomRoomSettings, type CustomRoomSettings } from '@trivia/shared';
import { coerceMiniGameSettings, type MiniGameSettings } from '../games/miniGameSettings';

const CUSTOM_ROOM_KEY = '@tavriko/custom-room-defaults-v1';
const MINI_GAME_PREFIX = '@tavriko/mini-game-defaults-v1/';

export type SavedCustomRoomDefaults = Pick<
  CustomRoomSettings,
  | 'maxPlayers'
  | 'minPlayers'
  | 'totalRounds'
  | 'questionTimeSec'
  | 'difficulty'
  | 'penaltyForWrong'
  | 'wrongPenaltyPoints'
  | 'readyRequired'
  | 'autoStartSec'
  | 'streakBonus'
  | 'lastRoundDouble'
  | 'noRepeatQuestions'
  | 'tieBreaker'
>;

/** Son kullanılan oda kurallarını saklar; şifre ve kategori gibi oturuma özel alanlar yazılmaz. */
export async function saveCustomRoomDefaults(settings: CustomRoomSettings): Promise<void> {
  const value: SavedCustomRoomDefaults = {
    maxPlayers: settings.maxPlayers,
    minPlayers: settings.minPlayers,
    totalRounds: settings.totalRounds,
    questionTimeSec: settings.questionTimeSec,
    difficulty: settings.difficulty,
    penaltyForWrong: settings.penaltyForWrong,
    wrongPenaltyPoints: settings.wrongPenaltyPoints,
    readyRequired: settings.readyRequired,
    autoStartSec: settings.autoStartSec,
    streakBonus: settings.streakBonus,
    lastRoundDouble: settings.lastRoundDouble,
    noRepeatQuestions: settings.noRepeatQuestions,
    tieBreaker: settings.tieBreaker,
  };
  try {
    await AsyncStorage.setItem(CUSTOM_ROOM_KEY, JSON.stringify(value));
  } catch {
    // Depolama kullanılamıyorsa oda oluşturma akışı etkilenmez.
  }
}

export async function loadCustomRoomDefaults(): Promise<SavedCustomRoomDefaults | null> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_ROOM_KEY);
    if (!raw) return null;
    // Bozuk veya eski kayıtlar sunucudaki aynı doğrulayıcıyla güvenli aralığa çekilir.
    const result = coerceCustomRoomSettings(JSON.parse(raw));
    return result.error ? null : result.settings;
  } catch {
    return null;
  }
}

export async function saveMiniGameDefaults(gameId: string, settings: MiniGameSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(`${MINI_GAME_PREFIX}${gameId}`, JSON.stringify(settings));
  } catch {
    // Kayıt başarısız olsa da oyun akışı devam eder.
  }
}

export async function loadMiniGameDefaults(gameId: string): Promise<MiniGameSettings | null> {
  try {
    const raw = await AsyncStorage.getItem(`${MINI_GAME_PREFIX}${gameId}`);
    if (!raw) return null;
    return coerceMiniGameSettings(gameId, JSON.parse(raw));
  } catch {
    return null;
  }
}

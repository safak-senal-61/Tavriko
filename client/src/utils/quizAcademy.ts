import { Linking, Platform } from 'react-native';
import { CLOUD_API_URL, CLOUD_BASE_URL } from '../config';
import { useGameStore } from '../store/gameStore';

/**
 * Quiz Akademisi köprüsü.
 *
 * Akademi ayrı bir origin'de çalıştığı için tarayıcıdaki Tavriko oturumu
 * doğrudan paylaşılamaz. Bunun yerine sunucudan 3 dakikalık, tek amaçlı bir
 * devir kodu alınır ve URL'in hash bölümünde Akademi'ye taşınır. Hash sunucuya
 * gönderilmez ve Akademi kodu okur okumaz adresten temizler.
 */
const configuredAcademyUrl = process.env.EXPO_PUBLIC_QUIZ_ACADEMY_URL?.trim();
const sameOriginAcademyUrl = Platform.OS === 'web' && typeof window !== 'undefined'
  ? `${window.location.origin}/akademi`
  : `${CLOUD_BASE_URL}/akademi`;

// Varsayılan: Akademi Tavriko'nun kendi alanında /akademi yolunda yayınlanır.
export const QUIZ_ACADEMY_URL = (configuredAcademyUrl || sameOriginAcademyUrl).replace(/\/+$/, '');

// Web'de çerez taşınır, kod hash'te kalır. Mobil uygulamada çerez olmadığı
// için kod tek seferlik sorgu parametresiyle gider; sunucu onu doğrulayıp
// erişim çerezini bıraktıktan sonra adresten temizler.
export const buildQuizAcademyUrl = (code: string): string =>
  Platform.OS === 'web'
    ? `${QUIZ_ACADEMY_URL}/#tavriko=${encodeURIComponent(code)}`
    : `${QUIZ_ACADEMY_URL}/?oturum=${encodeURIComponent(code)}`;

export type QuizAcademyOpenResult = 'opened' | 'auth-required';

export async function openQuizAcademy(): Promise<QuizAcademyOpenResult> {
  const token = useGameStore.getState().token;
  if (!token) return 'auth-required';

  // Popup engelleyicisi: pencere kullanıcı hareketiyle senkron açılmalı,
  // adresi ise devir kodu geldikten sonra atanır.
  const popup = Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.open('', '_blank')
    : null;

  try {
    const response = await fetch(`${CLOUD_API_URL}/auth/academy-handoff`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    const data = await response.json().catch(() => ({})) as { code?: string; error?: string };
    if (!response.ok || typeof data.code !== 'string') {
      throw new Error(data.error || 'Akademi bağlantısı oluşturulamadı.');
    }
    const url = buildQuizAcademyUrl(data.code);

    if (popup) {
      popup.opener = null;
      popup.location.href = url;
      return 'opened';
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.assign(url);
      return 'opened';
    }
    await Linking.openURL(url);
    return 'opened';
  } catch (error) {
    popup?.close();
    throw error;
  }
}

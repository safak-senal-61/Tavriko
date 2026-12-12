import { create } from 'zustand';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { NotificationItem } from '@trivia/shared';
import { plainDisplayText } from '@trivia/shared';
import { useGameStore } from './gameStore';
import { PAGE_TTL, PageDataError, fetchPageJson, pageDataCache } from '../utils/pageDataCache';
import { endpoint, inboxUrl } from '../utils/pageResources';
import { DEFAULT_API_BASE } from '../config';

const STORAGE_PREFIX = 'tavriko_notification_reads_v1:';
const SEEN_PREFIX = 'tavriko_notification_seen_at_v1:';
// SecureStore değerleri ~2 KB ile sınırlı; sunucu en fazla 50 bildirim döndürür.
// Fazlası Android'de yazımı sessizce bozuyor ve okundu bilgisi kayboluyordu.
const MAX_RECEIPTS = 60;
const SAMPLE_PREFIXES = ['notif_fr_sample', 'notif_duel_sample', 'notif_rew_sample'];
// Eski sürümlerin sahte varsayılan bildirimleri (tam eşleşme).
const MOCK_IDS = ['notif_welcome', 'notif_duel_1', 'notif_season'];

export function cleanNotifications(items: NotificationItem[]): NotificationItem[] {
  const unique = new Map<string, NotificationItem>();
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || SAMPLE_PREFIXES.some(p => item.id.startsWith(p)) || MOCK_IDS.includes(item.id)) continue;
    const merged = { ...unique.get(item.id), ...item };
    unique.set(item.id, { ...merged, title: plainDisplayText(merged.title || ''), sub: plainDisplayText(merged.sub || '') });
  }
  return Array.from(unique.values());
}

export const isInvitation = (item: NotificationItem) =>
  ['friend', 'friend_request', 'duel', 'match_invite'].includes(item.type);

/**
 * Okunmamış: bu cihazda okunmadı, hesap bazlı "görüldü" sınırından (seenAt)
 * sonra oluşturuldu ve yanıtlanmış bir davet değil.
 */
export const isUnread = (item: NotificationItem, readIds: string[], seenAt = 0) =>
  !readIds.includes(item.id)
  && !(seenAt > 0 && typeof item.createdAt === 'number' && item.createdAt <= seenAt)
  && !(isInvitation(item) && item.handled);

export const unreadCount = (items: NotificationItem[], readIds: string[], seenAt = 0) =>
  cleanNotifications(items).filter(item => isUnread(item, readIds, seenAt)).length;

function parseIds(raw: string | null | undefined): string[] {
  try {
    const value = JSON.parse(raw || '[]');
    return Array.isArray(value) ? value.filter(id => typeof id === 'string') : [];
  } catch { return []; }
}

/**
 * Okundu bilgisi kalıcıdır — hem web'de hem mobil uygulamada.
 * Web: localStorage (önceki davranışla aynı).
 * Mobil: expo-secure-store. Okuma asenkron olduğu için açılışta bellek
 * önbelleği doldurulur ve gelince mağazaya uygulanır; böylece uygulama
 * kapatılıp açıldığında görülmüş bildirimler YENİ sayılmaz (rozet 0 kalır).
 */
const nativeReceiptCache = new Map<string, string[]>();

const nativeSeenCache = new Map<string, number>();

function readSeenAt(userId: string): number {
  if (Platform.OS === 'web') {
    try { return Number(localStorage.getItem(SEEN_PREFIX + userId)) || 0; } catch { return 0; }
  }
  return nativeSeenCache.get(userId) ?? 0;
}

function saveSeenAt(userId: string | null, seenAt: number) {
  if (!userId || !(seenAt > 0)) return;
  if (Platform.OS === 'web') {
    try { localStorage.setItem(SEEN_PREFIX + userId, String(seenAt)); } catch {}
    return;
  }
  nativeSeenCache.set(userId, seenAt);
  void SecureStore.setItemAsync(SEEN_PREFIX + userId, String(seenAt)).catch(() => {});
}

function profileSeenAt(userId: string): number {
  const user = useGameStore.getState().user;
  return user?.id === userId ? Number(user.settings?.notificationsSeenAt) || 0 : 0;
}

function readReceipts(userId: string): string[] {
  if (Platform.OS === 'web') {
    try {
      return parseIds(localStorage.getItem(STORAGE_PREFIX + userId));
    } catch { return []; }
  }
  return nativeReceiptCache.get(userId) ?? [];
}

function saveReceipts(userId: string | null, all: string[]) {
  if (!userId) return;
  const ids = all.slice(-MAX_RECEIPTS);
  if (Platform.OS === 'web') {
    try { localStorage.setItem(STORAGE_PREFIX + userId, JSON.stringify(ids)); } catch {}
    return;
  }
  nativeReceiptCache.set(userId, ids);
  void SecureStore.setItemAsync(STORAGE_PREFIX + userId, JSON.stringify(ids)).catch(() => {});
}

/** Mobilde güvenli depodan okundu bilgilerini yükleyip mağazaya uygular. */
async function hydrateReceipts(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const [rawIds, rawSeen] = await Promise.all([
      SecureStore.getItemAsync(STORAGE_PREFIX + userId),
      SecureStore.getItemAsync(SEEN_PREFIX + userId),
    ]);
    const storedSeen = Number(rawSeen) || 0;
    if (storedSeen > 0) {
      nativeSeenCache.set(userId, Math.max(nativeSeenCache.get(userId) ?? 0, storedSeen));
      const current = useNotificationStore.getState();
      if (current.userId === userId && storedSeen > current.seenAt) useNotificationStore.setState({ seenAt: storedSeen });
    }
    const stored = parseIds(rawIds);
    if (!stored.length) return;
    const merged = Array.from(new Set([...(nativeReceiptCache.get(userId) ?? []), ...stored]));
    nativeReceiptCache.set(userId, merged);
    const state = useNotificationStore.getState();
    if (state.userId !== userId) return;
    const readIds = Array.from(new Set([...state.readIds, ...merged])).slice(-MAX_RECEIPTS);
    useNotificationStore.setState({
      readIds,
      toast: state.toast && readIds.includes(state.toast.id) ? null : state.toast,
    });
  } catch {}
}

interface NotificationState {
  userId: string | null;
  items: NotificationItem[];
  readIds: string[];
  /** Hesap bazlı "görüldü" sınırı (sunucu saatiyle epoch ms). */
  seenAt: number;
  loading: boolean;
  hydrated: boolean;
  error: string | null;
  toast: NotificationItem | null;
  activate: (userId: string | null, initial?: NotificationItem[]) => void;
  receive: (item: NotificationItem) => boolean;
  mergeSnapshot: (items: NotificationItem[]) => void;
  patch: (id: string, update: Partial<NotificationItem>) => void;
  markRead: (ids: string[]) => void;
  markAllSeen: () => void;
  dismissToast: () => void;
  refresh: (base: string, force?: boolean) => Promise<void>;
}

interface InboxSnapshot { notifications: NotificationItem[]; seenAt: number }

export const useNotificationStore = create<NotificationState>((set, get) => {
  let epoch = 0;
  let pending: Promise<void> | undefined;
  let apiBase = DEFAULT_API_BASE;
  let seenSync: Promise<void> | undefined;
  /** Görüldü bilgisini sunucuya yazar; uygulama silinse bile hesapta kalır. */
  const syncSeen = (owner: string) => {
    if (seenSync) return;
    const session = useGameStore.getState();
    if (!session.token || session.user?.id !== owner || session.user?.isGuest) return;
    seenSync = fetch(endpoint(apiBase, '/social/notifications/seen'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
      body: '{}',
    }).then(res => res.ok ? res.json() : null).then(data => {
      const seen = Number(data?.seenAt) || 0;
      if (seen > 0 && get().userId === owner && seen > get().seenAt) {
        saveSeenAt(owner, seen);
        set({ seenAt: seen });
      }
    }).catch(() => {}).finally(() => { seenSync = undefined; });
  };
  return {
  userId: null, items: [], readIds: [], seenAt: 0, loading: false, hydrated: false, error: null, toast: null,
  activate: (userId, initial = []) => {
    epoch++;
    pending = undefined;
    set({
      userId, items: userId ? cleanNotifications(initial) : [],
      readIds: userId ? readReceipts(userId) : [],
      // Profil (sunucu) ayarlarındaki sınır, yeniden kurulumdan sonra da geçerlidir.
      seenAt: userId ? Math.max(readSeenAt(userId), profileSeenAt(userId)) : 0,
      loading: false, hydrated: false, error: null, toast: null,
    });
    // Mobilde kalıcı okundu bilgileri asenkron yüklenir ve gelince uygulanır.
    if (userId) void hydrateReceipts(userId);
  },
  receive: item => {
    const clean = cleanNotifications([item])[0];
    if (!get().userId || !clean) return false;
    const existing = get().items.find(n => n.id === clean.id);
    const incoming = existing?.handled && isInvitation(existing)
      ? { ...clean, handled: existing.handled, sub: existing.sub } : clean;
    set(state => ({
      items: cleanNotifications([incoming, ...state.items.filter(n => n.id !== clean.id)]),
      toast: existing || !isUnread(clean, state.readIds, state.seenAt) ? state.toast : clean,
    }));
    return !existing && isUnread(clean, get().readIds, get().seenAt);
  },
  mergeSnapshot: fresh => {
    set(state => ({
      // Keep socket-only arrivals even if an older HTTP request finishes later.
      // A stale unhandled snapshot must not undo an accepted/declined invitation.
      items: cleanNotifications([
        ...state.items.filter(item => !fresh.some(n => n.id === item.id)),
        ...fresh.map(item => {
          const current = state.items.find(n => n.id === item.id);
          return current?.handled && isInvitation(current)
            ? { ...item, handled: current.handled, sub: current.sub } : item;
        }),
      ]),
    }));
  },
  patch: (id, update) => set(state => ({
    items: state.items.map(item => item.id === id ? { ...item, ...update } : item),
  })),
  markRead: ids => {
    const state = get();
    const available = new Set(state.items.map(item => item.id));
    const readIds = Array.from(new Set([...state.readIds, ...ids.filter(id => available.has(id))])).slice(-MAX_RECEIPTS);
    saveReceipts(state.userId, readIds);
    set({ readIds, toast: state.toast && readIds.includes(state.toast.id) ? null : state.toast });
  },
  dismissToast: () => set({ toast: null }),
  markAllSeen: () => {
    const state = get();
    const ids = state.items.filter(item => isUnread(item, state.readIds, state.seenAt)).map(item => item.id);
    if (ids.length) get().markRead(ids);
    // Sunucudaki hesap bazlı sınırı da ilerlet (yeniden kurulumda rozet 0 kalsın).
    if (state.userId && (ids.length || !state.seenAt)) syncSeen(state.userId);
  },
  refresh: (base, force) => {
    const owner = get().userId;
    if (!owner) return Promise.resolve();
    apiBase = base || apiBase;
    const session = useGameStore.getState();
    if (session.user?.id !== owner) return Promise.resolve();
    if (pending) return pending;
    const url = inboxUrl(base, owner);
    const stamp = pageDataCache.snapshot(url, owner).updatedAt;
    if (!force && get().hydrated && stamp !== undefined && Date.now() - stamp < PAGE_TTL.inbox) return Promise.resolve();
    const requestEpoch = epoch;
    const isCurrent = () => epoch === requestEpoch && get().userId === owner
      && useGameStore.getState().user?.id === owner && useGameStore.getState().token === session.token;
    // Avoid flashing the refresh icon when an automatic poll already has a snapshot.
    set({ loading: Boolean(force || !get().hydrated), error: null });
    pending = pageDataCache.load<InboxSnapshot>(url, PAGE_TTL.inbox, {
      scope: owner, token: session.token, force,
      fetcher: async signal => {
        const { notifications, seenAt } = await fetchPageJson<{ notifications: NotificationItem[]; seenAt?: number }>(url, signal, session.token);
        if (!Array.isArray(notifications)) throw new Error('Bildirimler alınamadı.');
        return { notifications, seenAt: Number(seenAt) || 0 };
      },
    }).then(snapshot => {
      if (!isCurrent()) return;
      // Eski önbellek biçimi (dizi) ile de uyumlu kal.
      const items = Array.isArray(snapshot) ? snapshot as NotificationItem[] : snapshot.notifications;
      const serverSeen = Array.isArray(snapshot) ? 0 : snapshot.seenAt;
      if (serverSeen > get().seenAt) {
        saveSeenAt(owner, serverSeen);
        set({ seenAt: serverSeen });
      }
      get().mergeSnapshot(items);
      set({ hydrated: true, error: null });
    }).catch(error => {
      if (!isCurrent()) return;
      if (error instanceof PageDataError && [401, 403, 404].includes(error.status)) set({ items: [], toast: null });
      set({ error: 'Bağlantı kurulamadı. Bildirimlerini yeniden yükleyebilirsin.' });
    }).finally(() => {
      if (epoch === requestEpoch) pending = undefined;
      if (isCurrent()) set({ loading: false });
    });
    return pending;
  },
  };
});

export function useUnreadCount() {
  return useNotificationStore(state => unreadCount(state.items, state.readIds, state.seenAt));
}

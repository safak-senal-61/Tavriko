import type { NotificationItem, UserProfile } from '@trivia/shared';
import { cleanNotifications, isUnread, unreadCount, useNotificationStore } from '../src/store/notificationStore';
import { useGameStore } from '../src/store/gameStore';

const makeNotification = (id: string, extra: Partial<NotificationItem> = {}): NotificationItem => ({
  id, type: 'system', title: 'Yeni haber', sub: 'Birlikte oyna.', timeText: 'Şimdi', ...extra,
});
const inbox = () => useNotificationStore.getState();
const session = (id: string | null, token = 'test-session') => {
  useGameStore.setState({ user: id ? { id } as UserProfile : null, token: id ? token : null });
  inbox().activate(id);
};

describe('Shared notification inbox and exact unread count', () => {
  const memory = new Map<string, string>();
  beforeEach(() => {
    memory.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (key: string) => memory.get(key) || null, setItem: (key: string, value: string) => memory.set(key, value) },
    });
    // Varsayılan: ağ çağrısı yok (görüldü senkronu testlerde gerçek sunucuya gitmez).
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    session('player-a');
  });
  afterEach(() => { session(null); vi.unstubAllGlobals(); });

  it('increments 0 → 1 → 2 and deduplicates both socket paths', () => {
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(0);
    expect(inbox().receive(makeNotification('one'))).toBe(true);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(1);
    expect(inbox().receive(makeNotification('two'))).toBe(true);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(2);
    expect(inbox().receive(makeNotification('two'))).toBe(false);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(2);
    expect(inbox().items).toHaveLength(2);
  });

  it('marks one and then all read without accepting any invite', () => {
    inbox().receive(makeNotification('one', { type: 'friend_request' }));
    inbox().receive(makeNotification('two'));
    inbox().markRead(['one']);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(1);
    expect(inbox().toast?.id).toBe('two');
    expect(inbox().items.find(n => n.id === 'one')?.handled).toBeUndefined();
    inbox().markRead(['one', 'two']);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(0);
    expect(inbox().toast).toBeNull();
  });

  it('dismisses a banner without silently marking its notification read', () => {
    inbox().receive(makeNotification('one'));
    inbox().dismissToast();
    expect(inbox().toast).toBeNull();
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(1);
  });

  it('clears all five seen notifications without accepting invitations, then counts a new socket arrival', () => {
    for (let i = 0; i < 5; i++) inbox().receive(makeNotification(`seen-${i}`, { type: 'friend_request' }));
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(5);
    inbox().markAllSeen();
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(0);
    expect(inbox().items.every(item => !item.handled)).toBe(true);
    expect(inbox().toast).toBeNull();
    inbox().receive(makeNotification('after-seen'));
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(1);
    inbox().markAllSeen();
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(0);
  });

  it('persists read receipts across reloads on the same account', () => {
    inbox().receive(makeNotification('one'));
    inbox().markRead(['one']);
    inbox().activate('player-a', [makeNotification('one'), makeNotification('two')]);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(1);
    expect(inbox().receive(makeNotification('one'))).toBe(false);
  });

  it('isolates account receipts and clears banners on logout', () => {
    inbox().receive(makeNotification('one'));
    inbox().markRead(['one']);
    inbox().activate('player-b', [makeNotification('one')]);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(1);
    inbox().activate(null);
    expect(inbox().items).toEqual([]);
    expect(inbox().toast).toBeNull();
    expect(inbox().receive(makeNotification('two'))).toBe(false);
  });

  it('does not lose socket arrivals when an older HTTP snapshot completes', () => {
    inbox().receive(makeNotification('late'));
    inbox().mergeSnapshot([makeNotification('earlier')]);
    expect(inbox().items.map(n => n.id)).toEqual(['late', 'earlier']);
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(2);
  });

  it('does not revert handled invites on stale HTTP or socket delivery', () => {
    const invite = makeNotification('invite', { type: 'duel' });
    inbox().receive(invite);
    inbox().patch('invite', { handled: 'accepted', sub: 'Kabul edildi.' });
    inbox().mergeSnapshot([invite]);
    inbox().receive(invite);
    expect(inbox().items[0].handled).toBe('accepted');
    expect(inbox().items[0].sub).toBe('Kabul edildi.');
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(0);
  });

  it('counts an incoming system acceptance message even if marked handled', () => {
    expect(isUnread(makeNotification('accept', { type: 'system', handled: 'accepted' }), [])).toBe(true);
    expect(isUnread(makeNotification('decline', { type: 'friend_request', handled: 'declined' }), [])).toBe(false);
  });

  it('filters only legacy samples and merges duplicates', () => {
    expect(cleanNotifications([
      makeNotification('notif_fr_sample_1'), makeNotification('notif_duel_sample_2'),
      makeNotification('notif_rew_sample_3'), makeNotification('real'), makeNotification('real', { sub: 'Güncel' }),
    ])).toEqual([makeNotification('real', { sub: 'Güncel' })]);
  });

  it('stays functional when browser storage is blocked', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw new Error('SecurityError'); } });
    expect(() => inbox().activate('private-browser')).not.toThrow();
    inbox().receive(makeNotification('one'));
    expect(() => inbox().markRead(['one'])).not.toThrow();
    expect(unreadCount(inbox().items, inbox().readIds)).toBe(0);
  });

  it('ignores an HTTP response after changing accounts', async () => {
    let resolve!: (value: unknown) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise(done => { resolve = done; })));
    const request = inbox().refresh('/api');
    await Promise.resolve();
    session('player-b');
    resolve({ ok: true, json: async () => ({ notifications: [makeNotification('private-a')] }) });
    await request;
    expect(inbox().userId).toBe('player-b');
    expect(inbox().items).toEqual([]);
  });

  it('shows a retryable error without losing existing messages', async () => {
    inbox().receive(makeNotification('one'));
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await inbox().refresh('/api');
    expect(inbox().error).toContain('yeniden');
    expect(inbox().items).toHaveLength(1);
    expect(inbox().loading).toBe(false);
  });

  it('coalesces initial reads, keeps an empty inbox warm and allows a manual refresh', async () => {
    const fetcher = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ notifications: [] })));
    vi.stubGlobal('fetch', fetcher);
    const initial = inbox().refresh('/api');
    expect(inbox().refresh('/api')).toBe(initial);
    await initial;
    expect(inbox().hydrated).toBe(true);
    await inbox().refresh('/api');
    expect(fetcher).toHaveBeenCalledTimes(1);
    await inbox().refresh('/api', true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('does not merge a snapshot from before a same-account relogin', async () => {
    let resolve!: (value: Response) => void;
    const fetcher = vi.fn()
      .mockImplementationOnce(() => new Promise(done => { resolve = done; }))
      .mockImplementationOnce(async () => new Response(JSON.stringify({ notifications: [makeNotification('new-session')] })));
    vi.stubGlobal('fetch', fetcher);
    const initial = inbox().refresh('/api');
    await Promise.resolve();
    session(null);
    session('player-a', 'another-session');
    await inbox().refresh('/api');
    resolve(new Response(JSON.stringify({ notifications: [makeNotification('old-session')] })));
    await initial;
    expect(inbox().items.map(item => item.id)).toEqual(['new-session']);
  });

  it('treats notifications created before the account seenAt as read (survives reinstall)', () => {
    const old = makeNotification('old', { createdAt: 1_000 });
    const fresh = makeNotification('fresh', { createdAt: 3_000 });
    expect(isUnread(old, [], 2_000)).toBe(false);
    expect(isUnread(fresh, [], 2_000)).toBe(true);
    expect(isUnread(makeNotification('legacy'), [], 2_000)).toBe(true);
    expect(unreadCount([old, fresh], [], 2_000)).toBe(1);
  });

  it('applies the server seenAt from the inbox snapshot even with empty local storage', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      notifications: [makeNotification('a', { createdAt: 1_000 }), makeNotification('b', { createdAt: 2_000 }), makeNotification('c', { createdAt: 5_000 })],
      seenAt: 2_500,
    }))));
    await inbox().refresh('/api', true);
    expect(inbox().seenAt).toBe(2_500);
    expect(unreadCount(inbox().items, inbox().readIds, inbox().seenAt)).toBe(1);
  });

  it('syncs seen state to the server when the inbox is opened', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ success: true, seenAt: 9_000 })));
    vi.stubGlobal('fetch', fetcher);
    inbox().receive(makeNotification('x', { createdAt: 8_000 }));
    inbox().markAllSeen();
    await new Promise(done => setTimeout(done, 0));
    expect(fetcher).toHaveBeenCalledWith(expect.stringContaining('/social/notifications/seen'), expect.objectContaining({ method: 'POST' }));
    expect(inbox().seenAt).toBe(9_000);
    session('player-a');
    expect(inbox().seenAt).toBe(9_000);
  });
});

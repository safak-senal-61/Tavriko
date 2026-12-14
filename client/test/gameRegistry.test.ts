import { GAME_DEFINITIONS, QUIZ_GAME_ID, createGameRegistry, getRegistry, isPlayable, sanitizeOverrides } from '../src/games/registry';
import type { GameDefinition } from '../src/games/types';

const base = GAME_DEFINITIONS.find(g => g.id === 'sequence-memory')!;
const extra = (over: Partial<GameDefinition>): GameDefinition => ({ ...base, id: 'new-game', route: '/games/new-game', order: 50, ...over });

describe('game registry', () => {
  it('has unique ids and complete metadata', () => {
    const ids = GAME_DEFINITIONS.map(g => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of GAME_DEFINITIONS) {
      expect(g.title && g.shortDescription && g.category && g.route && g.version).toBeTruthy();
      expect(typeof g.active).toBe('boolean');
      expect(typeof g.published).toBe('boolean');
      expect(typeof g.order).toBe('number');
    }
  });

  it('discover() is sorted by order and excludes the Tavriko quiz itself', () => {
    const list = getRegistry().discover();
    const orders = list.map(g => g.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(list.some(g => g.id === QUIZ_GAME_ID)).toBe(false);
    expect(list.length).toBeGreaterThanOrEqual(4);
  });

  it('coming soon / inactive games are never playable, even with overrides', () => {
    const soon = GAME_DEFINITIONS.filter(g => g.availability === 'coming_soon');
    expect(soon.length).toBeGreaterThanOrEqual(1);
    const reg = getRegistry(Object.fromEntries(soon.map(g => [g.id, { active: true, availability: 'available' as const }])));
    for (const g of soon) expect(isPlayable(reg.get(g.id)!)).toBe(false);
    const off = getRegistry({ 'sequence-memory': { active: false } }).get('sequence-memory')!;
    expect(isPlayable(off)).toBe(false);
  });

  it('unpublished games are hidden and order can be overridden', () => {
    const reg = getRegistry({ 'sequence-memory': { published: false }, 'mini-04': { order: -1 } });
    const ids = reg.discover().map(g => g.id);
    expect(ids).not.toContain('sequence-memory');
    expect(ids[0]).toBe('mini-04');
  });

  it('registering a new game makes it appear without touching the hub; duplicate ids throw', () => {
    const reg = createGameRegistry(GAME_DEFINITIONS);
    reg.register(extra({}));
    expect(reg.discover().map(g => g.id)).toContain('new-game');
    expect(reg.resolve('/games/new-game')?.id).toBe('new-game');
    expect(() => reg.register(extra({}))).toThrow();
    expect(isPlayable(reg.get('new-game')!)).toBe(true);
  });

  it('sanitizeOverrides keeps only safe fields', () => {
    const out = sanitizeOverrides({ a: { active: false, order: 3, evil: 'x', load: 1 }, b: 'nope', c: { order: 'NaN' } });
    expect(out.a).toEqual({ active: false, order: 3 });
    expect(out.b ?? {}).toEqual({});
    expect(sanitizeOverrides(null)).toEqual({});
  });
});

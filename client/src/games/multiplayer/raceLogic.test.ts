import { describe, expect, it } from 'vitest';
import {
  allFinished,
  createRoomCode,
  hostPlayerId,
  isValidRoomCode,
  normalizeRoomCode,
  parseRacePlayer,
  raceChannelName,
  rankRacePlayers,
  type RacePlayer,
} from './raceLogic';

const player = (over: Partial<RacePlayer>): RacePlayer => ({
  playerId: 'p1',
  displayName: 'Oyuncu',
  score: null,
  finishedAt: null,
  joinedAt: 1,
  host: false,
  phase: 'lobby',
  ...over,
});

describe('room codes', () => {
  it('creates six character codes without ambiguous characters', () => {
    const code = createRoomCode(() => 0);
    expect(code).toHaveLength(6);
    expect(isValidRoomCode(code)).toBe(true);
    expect(code).not.toMatch(/[IO01]/);
  });

  it('normalizes user input', () => {
    expect(normalizeRoomCode(' ab-c 12 ')).toBe('ABC12');
    expect(isValidRoomCode(normalizeRoomCode('ab-c12'))).toBe(false);
    expect(isValidRoomCode('ABC234')).toBe(true);
    expect(raceChannelName('abc234')).toBe('tavriko-race-ABC234');
  });
});

describe('hostPlayerId', () => {
  it('prefers the host flag, then the earliest join', () => {
    const players = [
      player({ playerId: 'a', joinedAt: 5 }),
      player({ playerId: 'b', joinedAt: 9, host: true }),
    ];
    expect(hostPlayerId(players)).toBe('b');
    expect(hostPlayerId([player({ playerId: 'a', joinedAt: 7 }), player({ playerId: 'b', joinedAt: 2 })])).toBe('b');
    expect(hostPlayerId([])).toBeNull();
  });
});

describe('rankRacePlayers', () => {
  it('orders by score, then finish time, then join time', () => {
    const rankings = rankRacePlayers([
      player({ playerId: 'slow', score: 100, finishedAt: 900, joinedAt: 1 }),
      player({ playerId: 'fast', score: 100, finishedAt: 500, joinedAt: 2 }),
      player({ playerId: 'high', score: 200, finishedAt: 800, joinedAt: 3 }),
      player({ playerId: 'quit', score: null, finishedAt: null, joinedAt: 0 }),
    ]);
    expect(rankings.map(r => r.playerId)).toEqual(['high', 'fast', 'slow', 'quit']);
    expect(rankings.map(r => r.rank)).toEqual([1, 2, 3, 4]);
    expect(rankings[3]).toMatchObject({ score: 0, finished: false });
  });

  it('reports when everyone has finished', () => {
    expect(allFinished([])).toBe(false);
    expect(allFinished([player({ playerId: 'a', finishedAt: 1 })])).toBe(true);
    expect(allFinished([player({ playerId: 'a', finishedAt: 1 }), player({ playerId: 'b' })])).toBe(false);
  });
});

describe('parseRacePlayer', () => {
  it('rejects malformed entries and clamps values', () => {
    expect(parseRacePlayer(null)).toBeNull();
    expect(parseRacePlayer({ displayName: 'x' })).toBeNull();
    const parsed = parseRacePlayer({ playerId: 'p', displayName: ' Ada ', score: -5, finishedAt: 0, joinedAt: 3, phase: 'playing' });
    expect(parsed).toMatchObject({ playerId: 'p', displayName: 'Ada', score: 0, finishedAt: null, phase: 'playing', joinedAt: 3 });
  });
});

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { DEFAULT_API_BASE } from '../config';
import { getRegistry, isPlayable, sanitizeOverrides } from './registry';
import { recordProgress } from './progressStore';
import type { GameOverrides, GameResult } from './types';

/**
 * Oyun Merkezi'nin hafif, bağımsız durumu:
 *  - sunucudan gelen oyun geçersiz kılmaları (aç/kapat, sıra, "yakında")
 *  - oyun başına yerel geçmiş (en iyi skor, oynama sayısı)
 * Tavriko bilgi yarışması durumundan (gameStore) tamamen ayrıdır.
 */

export interface GameHistoryEntry {
  plays: number;
  bestScore: number;
  lastScore: number;
  lastPlayedAt: number;
}

const OVERRIDES_KEY = 'tavriko_game_overrides_v1';
const HISTORY_KEY = 'tavriko_game_history_v1';
const OVERRIDES_TTL_MS = 10 * 60_000;

async function readKey(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeKey(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Depolama hatası oyunu bozmamalı.
  }
}

export function parseHistory(raw: string | null): Record<string, GameHistoryEntry> {
  try {
    const data = raw ? JSON.parse(raw) : null;
    if (!data || typeof data !== 'object') return {};
    const out: Record<string, GameHistoryEntry> = {};
    for (const [id, v] of Object.entries(data as Record<string, any>)) {
      if (v && Number.isFinite(v.plays) && Number.isFinite(v.bestScore)) {
        out[id] = { plays: v.plays, bestScore: v.bestScore, lastScore: Number(v.lastScore) || 0, lastPlayedAt: Number(v.lastPlayedAt) || 0 };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function recordResult(
  history: Record<string, GameHistoryEntry>,
  gameId: string,
  result: GameResult,
  now = Date.now(),
): Record<string, GameHistoryEntry> {
  const prev = history[gameId];
  const score = Math.max(0, Math.round(Number.isFinite(result.score) ? result.score : 0));
  return {
    ...history,
    [gameId]: {
      plays: (prev?.plays ?? 0) + 1,
      bestScore: Math.max(prev?.bestScore ?? 0, score),
      lastScore: score,
      lastPlayedAt: now,
    },
  };
}

interface HubState {
  overrides: GameOverrides;
  overridesFetchedAt: number;
  history: Record<string, GameHistoryEntry>;
  hydrated: boolean;
}

export const useGameHubStore = create<HubState>(() => ({
  overrides: {},
  overridesFetchedAt: 0,
  history: {},
  hydrated: false,
}));

let hydrating: Promise<void> | null = null;
export function hydrateGameHub(): Promise<void> {
  if (useGameHubStore.getState().hydrated) return Promise.resolve();
  if (hydrating) return hydrating;
  hydrating = (async () => {
    const [ov, hist] = await Promise.all([readKey(OVERRIDES_KEY), readKey(HISTORY_KEY)]);
    let overrides: GameOverrides = {};
    try { overrides = sanitizeOverrides(ov ? JSON.parse(ov) : null); } catch { /* bozuk önbellek yok sayılır */ }
    useGameHubStore.setState({ overrides, history: parseHistory(hist), hydrated: true });
  })().finally(() => { hydrating = null; });
  return hydrating;
}

let inflight: Promise<void> | null = null;
/** Geçersiz kılmaları sunucudan çeker; en fazla 10 dakikada bir, hata durumunda yerel kopya geçerlidir. */
export function refreshGameOverrides(force = false): Promise<void> {
  const { overridesFetchedAt } = useGameHubStore.getState();
  if (!force && Date.now() - overridesFetchedAt < OVERRIDES_TTL_MS) return Promise.resolve();
  if (inflight) return inflight;
  inflight = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await fetch(`${DEFAULT_API_BASE}/games/registry`, { signal: controller.signal });
      if (!response.ok) return;
      const overrides = sanitizeOverrides(await response.json().catch(() => null));
      useGameHubStore.setState({ overrides, overridesFetchedAt: Date.now() });
      void writeKey(OVERRIDES_KEY, JSON.stringify(overrides));
    } catch {
      // Çevrimdışı: son bilinen değerler kullanılır.
    } finally {
      clearTimeout(timer);
    }
  })().finally(() => { inflight = null; });
  return inflight;
}

export function reportGameResult(gameId: string, result: GameResult): void {
  const history = recordResult(useGameHubStore.getState().history, gameId, result);
  useGameHubStore.setState({ history });
  void writeKey(HISTORY_KEY, JSON.stringify(history));
  // Ortak ilerleme (puan, başarım) kendi hatasını yutar; oyun akışını asla etkilemez.
  const availableGameIds = getRegistry(useGameHubStore.getState().overrides).discover().filter(isPlayable).map(g => g.id);
  void recordProgress(gameId, result, { playedGameIds: Object.keys(history), availableGameIds }).catch(() => undefined);
}

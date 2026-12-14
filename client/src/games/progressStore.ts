import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { applyResult, EMPTY_PROGRESS, parseProgress, type ApplyOutcome, type Progress } from './progress';
import type { GameResult } from './types';

const KEY = 'tavriko_game_progress_v1';

interface ProgressState {
  progress: Progress;
  hydrated: boolean;
  /** Son bitirilen oyunun sonucu; toast ve hub kartı gösterir. */
  lastOutcome: (ApplyOutcome & { gameId: string; at: number }) | null;
}

export const useProgressStore = create<ProgressState>(() => ({ progress: { ...EMPTY_PROGRESS }, hydrated: false, lastOutcome: null }));

let hydrating: Promise<void> | null = null;
export function hydrateProgress(): Promise<void> {
  if (useProgressStore.getState().hydrated) return Promise.resolve();
  if (hydrating) return hydrating;
  hydrating = (async () => {
    let raw: string | null = null;
    try { raw = await AsyncStorage.getItem(KEY); } catch { /* okunamazsa boş başlar */ }
    // Hidratasyon sırasında oynanmış bir sonuç varsa üzerine yazma.
    if (!useProgressStore.getState().hydrated) useProgressStore.setState({ progress: parseProgress(raw), hydrated: true });
  })().finally(() => { hydrating = null; });
  return hydrating;
}

export async function recordProgress(
  gameId: string,
  result: GameResult,
  ctx: { playedGameIds: string[]; availableGameIds: string[] },
): Promise<ApplyOutcome> {
  await hydrateProgress();
  const outcome = applyResult(useProgressStore.getState().progress, gameId, result, ctx);
  useProgressStore.setState({ progress: outcome.progress, lastOutcome: { ...outcome, gameId, at: Date.now() } });
  try { await AsyncStorage.setItem(KEY, JSON.stringify(outcome.progress)); } catch { /* depolama hatası oyunu bozmaz */ }
  return outcome;
}

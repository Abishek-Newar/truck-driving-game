import { loadSave } from '@/lib/save';
import { newCareer } from '../economy/economyRuntime';
import { initMissions } from '../missions/missionRuntime';
import { applySave } from './snapshot';

export type BootResult =
  | { kind: 'new' }
  | { kind: 'loaded'; savedAt: number }
  /** A save existed but couldn't be read: it was backed up and a new game started. */
  | { kind: 'unreadable'; reason: string };

/** Starts a brand-new career and job board. */
export function startNewGame(): void {
  newCareer();
  initMissions(Date.now());
}

let booting: Promise<BootResult> | null = null;

/**
 * Loads the guest save (or starts a new game) before the scene mounts. Runs once per page,
 * so React StrictMode's double effects can't apply it twice.
 */
export function bootGame(): Promise<BootResult> {
  booting ??= (async (): Promise<BootResult> => {
    const result = await loadSave();
    if (result.status === 'loaded') {
      applySave(result.data);
      return { kind: 'loaded', savedAt: result.data.savedAt };
    }
    startNewGame();
    return result.status === 'none'
      ? { kind: 'new' }
      : { kind: 'unreadable', reason: result.reason };
  })();
  return booting;
}

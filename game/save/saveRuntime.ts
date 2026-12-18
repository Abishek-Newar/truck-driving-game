import { clearSave, writeSave } from '@/lib/save';
import { useGameStore } from '../store/gameStore';
import { useSaveStore } from '../store/saveStore';
import { isRestorePending } from '../vehicles/teleport';
import { captureSave } from './snapshot';

/**
 * Serialised writes: one save at a time, and a request made during a write runs once
 * more afterwards (so the newest state always lands).
 */
let writing: Promise<void> | null = null;
let again = false;
/** Set while wiping, so a pending autosave can't recreate the save. */
let disabled = false;

export function saveNow(): Promise<void> {
  // Before the rig exists (or has been put back), telemetry would save the wrong pose.
  if (disabled || !useGameStore.getState().ready || isRestorePending()) return Promise.resolve();
  if (writing) {
    again = true;
    return writing;
  }
  writing = (async () => {
    do {
      again = false;
      try {
        await writeSave(captureSave());
        useSaveStore.setState({ lastSavedAt: Date.now(), error: null });
      } catch (e) {
        useSaveStore.setState({ error: String(e) });
      }
    } while (again && !disabled);
    writing = null;
  })();
  return writing;
}

/** Deletes the guest save and stops saving until the page reloads (dev / new game). */
export async function wipeSave(): Promise<void> {
  disabled = true;
  await writing;
  await clearSave();
}

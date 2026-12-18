import { indexedDbStorage } from './indexedDb';
import { parseSave } from './migrate';
import type { SaveData, SaveSummary } from './schema';
import type { SaveStorage } from './storage';

export { SAVE_VERSION, saveSchema } from './schema';
export type { SaveData, SavedJob, SavedMission, SaveSummary } from './schema';
export { parseSave } from './migrate';

/** Client-side save API. Browser only: call from effects or event handlers. */

let storage: SaveStorage = indexedDbStorage;

/** Swaps the backend (tests now, cloud saves in Phase 5). */
export function setSaveStorage(next: SaveStorage): void {
  storage = next;
}

export type LoadResult =
  | { status: 'loaded'; data: SaveData }
  | { status: 'none' }
  /** The stored save could not be read; it was backed up and the game starts fresh. */
  | { status: 'unreadable'; reason: string };

export async function loadSave(): Promise<LoadResult> {
  let raw: unknown;
  try {
    raw = await storage.load();
  } catch (e) {
    return { status: 'unreadable', reason: `storage: ${String(e)}` };
  }
  const parsed = parseSave(raw);
  if (parsed.ok) return { status: 'loaded', data: parsed.data };
  if (parsed.reason === 'empty') return { status: 'none' };
  await storage.backup(raw).catch(() => undefined);
  return { status: 'unreadable', reason: parsed.detail ?? parsed.reason };
}

export async function writeSave(data: SaveData): Promise<void> {
  await storage.save(data);
}

export async function clearSave(): Promise<void> {
  await storage.clear();
}

/** A short summary for the landing page, or null when there is no readable save. */
export async function peekSave(): Promise<SaveSummary | null> {
  const result = await loadSave().catch(() => null);
  if (result?.status !== 'loaded') return null;
  const { savedAt, profile } = result.data;
  return {
    savedAt,
    money: profile.money,
    xp: profile.xp,
    deliveries: profile.stats.deliveries,
  };
}

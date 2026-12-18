import { create } from 'zustand';

/** Save status for the HUD. */
interface SaveState {
  /** Epoch ms of the last successful save, or null. */
  lastSavedAt: number | null;
  /** Last write error, cleared by the next successful save. */
  error: string | null;
  /** A one-off notice from loading (e.g. an unreadable save was replaced). */
  notice: string | null;
}

export const useSaveStore = create<SaveState>(() => ({
  lastSavedAt: null,
  error: null,
  notice: null,
}));

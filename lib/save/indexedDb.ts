import { del, get, set } from 'idb-keyval';
import type { SaveStorage } from './storage';

const KEY = 'openhaul:guest';
const BACKUP_KEY = `${KEY}:backup`;

/** Guest saves in the browser's IndexedDB (idb-keyval's default store). */
export const indexedDbStorage: SaveStorage = {
  load: () => get(KEY),
  save: (data) => set(KEY, data),
  clear: () => del(KEY),
  backup: (data) => set(BACKUP_KEY, data),
};

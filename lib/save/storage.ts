/**
 * Where saves live. Guests use IndexedDB (indexedDb.ts); Phase 5 adds a cloud adapter
 * with the same shape. Adapters store raw data: validation happens in index.ts.
 */
export interface SaveStorage {
  load(): Promise<unknown>;
  save(data: unknown): Promise<void>;
  clear(): Promise<void>;
  /** Keeps a copy of data that failed to load, so a bad update can't destroy it. */
  backup(data: unknown): Promise<void>;
}

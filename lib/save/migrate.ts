import { SAVE_VERSION, saveSchema, type SaveData } from './schema';

/**
 * `migrations[n]` turns a version-n save into version n+1. Add one whenever SAVE_VERSION
 * is bumped; never edit an old step.
 */
const migrations: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {};

export type ParseResult =
  | { ok: true; data: SaveData; migrated: boolean }
  | { ok: false; reason: 'empty' | 'newer' | 'corrupt'; detail?: string };

/** Validates (and upgrades) raw stored data. Never throws. */
export function parseSave(raw: unknown): ParseResult {
  if (raw === undefined || raw === null) return { ok: false, reason: 'empty' };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'corrupt' };

  let data = raw as Record<string, unknown>;
  const start = data.version;
  if (typeof start !== 'number' || !Number.isInteger(start) || start < 1) {
    return { ok: false, reason: 'corrupt', detail: 'missing version' };
  }
  if (start > SAVE_VERSION) return { ok: false, reason: 'newer' };

  try {
    for (let v = start; v < SAVE_VERSION; v++) {
      const step = migrations[v];
      if (!step) return { ok: false, reason: 'corrupt', detail: `no migration from v${v}` };
      data = { ...step(data), version: v + 1 };
    }
  } catch (e) {
    return { ok: false, reason: 'corrupt', detail: String(e) };
  }

  const parsed = saveSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: 'corrupt', detail: parsed.error.message };
  return { ok: true, data: parsed.data, migrated: start !== SAVE_VERSION };
}

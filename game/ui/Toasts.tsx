'use client';

import { useEffect, useState } from 'react';
import { useSaveStore } from '../store/saveStore';
import { onGameEvent } from '../systems/events';

const LEVEL_MS = 4000;
const SAVED_MS = 1800;

/** Level-up banner, a brief "Saved" mark and one-off load notices. */
export function Toasts() {
  const [level, setLevel] = useState<number | null>(null);
  const notice = useSaveStore((s) => s.notice);
  const error = useSaveStore((s) => s.error);

  useEffect(() => onGameEvent('levelUp', ({ level }) => setLevel(level)), []);
  useEffect(() => {
    if (level === null) return;
    const id = window.setTimeout(() => setLevel(null), LEVEL_MS);
    return () => window.clearTimeout(id);
  }, [level]);
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => useSaveStore.setState({ notice: null }), 8000);
    return () => window.clearTimeout(id);
  }, [notice]);

  return (
    <div className="flex flex-col items-center gap-2">
      {level !== null && (
        <div className="rounded-xl bg-sky-600/85 px-5 py-2 text-center shadow-xl">
          <div className="text-xs tracking-widest text-sky-100 uppercase">Level up</div>
          <div className="text-xl font-bold">Level {level}</div>
        </div>
      )}
      {notice && <div className="rounded-lg bg-amber-600/85 px-3 py-1.5 text-sm">{notice}</div>}
      {error && (
        <div className="rounded-lg bg-red-700/85 px-3 py-1.5 text-sm">Saving failed: {error}</div>
      )}
    </div>
  );
}

/** A small "Saved ✓" that shows briefly after each save. */
export function SavedMark() {
  const savedAt = useSaveStore((s) => s.lastSavedAt);
  const [visibleFor, setVisibleFor] = useState<number | null>(null);
  useEffect(() => {
    if (savedAt === null) return;
    const show = window.setTimeout(() => setVisibleFor(savedAt), 0);
    const hide = window.setTimeout(() => setVisibleFor(null), SAVED_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [savedAt]);
  if (visibleFor === null) return null;
  return <span className="text-xs text-white/70">Saved ✓</span>;
}

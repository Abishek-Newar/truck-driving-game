'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearSave, peekSave, type SaveSummary } from '@/lib/save';

type State =
  { kind: 'checking' } | { kind: 'none' } | { kind: 'save'; summary: SaveSummary; ago: string };

const primary =
  'rounded-lg bg-amber-400 px-6 py-3 text-center font-semibold text-neutral-950 transition hover:bg-amber-300 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-none';
const secondary =
  'rounded-lg border border-neutral-600 px-6 py-3 text-center font-semibold text-neutral-200 transition hover:border-neutral-400 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-none';

function timeAgo(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

/** Continue / New game when this browser has a guest save; otherwise Play as Guest. */
export function SaveMenu() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'checking' });
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let live = true;
    void peekSave().then((summary) => {
      if (!live) return;
      setState(
        summary
          ? { kind: 'save', summary, ago: timeAgo(Date.now() - summary.savedAt) }
          : { kind: 'none' },
      );
    });
    return () => {
      live = false;
    };
  }, []);

  const newGame = async () => {
    await clearSave();
    router.push('/play');
  };

  if (state.kind !== 'save') {
    return (
      <Link href="/play" className={primary} aria-busy={state.kind === 'checking'}>
        Play as Guest
      </Link>
    );
  }

  const { summary, ago } = state;
  return (
    <>
      <Link href="/play" className={primary}>
        Continue
        <span className="block text-xs font-normal">
          {money.format(summary.money)} · {summary.deliveries}{' '}
          {summary.deliveries === 1 ? 'delivery' : 'deliveries'} · saved {ago}
        </span>
      </Link>
      {confirming ? (
        <div className="rounded-lg border border-red-500/60 p-3 text-center text-sm">
          <p className="mb-2 text-neutral-300">Erase your saved progress and start over?</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void newGame()}
              className="flex-1 rounded-md bg-red-500 px-3 py-2 font-semibold text-white hover:bg-red-400"
            >
              Erase &amp; start
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="flex-1 rounded-md border border-neutral-600 px-3 py-2 hover:border-neutral-400"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={secondary}>
          New game
        </button>
      )}
    </>
  );
}

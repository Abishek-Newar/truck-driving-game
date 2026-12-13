'use client';

import dynamic from 'next/dynamic';

// The game touches window/WebGL/WASM, so it is only ever rendered on the client.
const GameRoot = dynamic(() => import('@/game/GameRoot'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 flex items-center justify-center bg-neutral-950 text-neutral-400">
      Loading game…
    </div>
  ),
});

export function GameLoader() {
  return <GameRoot />;
}

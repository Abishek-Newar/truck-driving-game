'use client';

import { Canvas } from '@react-three/fiber';
import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import { tuning } from './config/tuning';
import { Scene } from './Scene';
import { useGameStore } from './store/gameStore';
import { Hud } from './ui/Hud';

const isDev = process.env.NODE_ENV === 'development';

// Leva + stats are dev-only and never shipped to production bundles.
const DevTools = isDev ? dynamic(() => import('./debug/DevTools'), { ssr: false }) : null;

export default function GameRoot() {
  const ready = useGameStore((s) => s.ready);
  return (
    <div className="fixed inset-0 bg-[#a9c8e8]">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ fov: tuning.camera.fov, near: 0.1, far: 1500, position: [0, 6, -15] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>
      {ready ? (
        <Hud />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-700">
          Loading physics…
        </div>
      )}
      {DevTools && <DevTools />}
    </div>
  );
}

'use client';

import { Stats } from '@react-three/drei';
import { Leva } from 'leva';
import { useDebugStore } from '../store/debugStore';
import { DebugPanel } from './DebugPanel';

/** Dev-only: Leva tuning panel + optional FPS stats. Loaded lazily, never in production. */
export default function DevTools() {
  const showStats = useDebugStore((s) => s.showStats);
  return (
    <>
      <Leva collapsed titleBar={{ title: 'Tuning' }} />
      <DebugPanel />
      {showStats && <Stats />}
    </>
  );
}

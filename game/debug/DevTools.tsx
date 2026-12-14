'use client';

import { Stats } from '@react-three/drei';
import { Leva } from 'leva';
import { useEffect } from 'react';
import { playerTelemetry, trailerTelemetry } from '../vehicles/playerTelemetry';
import { requestTeleport } from '../vehicles/teleport';
import { getWorldMap } from '../world/map';
import { useDebugStore } from '../store/debugStore';
import { DebugPanel } from './DebugPanel';
import { teleportToRoad, teleportToSite } from './teleportTargets';

/** Dev-only: Leva tuning panel + optional FPS stats. Loaded lazily, never in production. */
export default function DevTools() {
  const showStats = useDebugStore((s) => s.showStats);
  // Console / automated-test hooks (development builds only).
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__openHaul = {
      teleportToSite,
      teleportToRoad,
      requestTeleport,
      heightAt: (x: number, z: number) => getWorldMap().terrain.heightAt(x, z),
      playerTelemetry,
      trailerTelemetry,
    };
    return () => {
      delete w.__openHaul;
    };
  }, []);
  return (
    <>
      <Leva collapsed titleBar={{ title: 'Tuning' }} />
      <DebugPanel />
      {showStats && <Stats />}
    </>
  );
}

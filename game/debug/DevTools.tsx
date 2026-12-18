'use client';

import { Stats } from '@react-three/drei';
import { Leva } from 'leva';
import { useEffect } from 'react';
import { economy } from '../economy/economyRuntime';
import * as economyApi from '../economy/economyRuntime';
import { missions } from '../missions/missionRuntime';
import { saveNow, wipeSave } from '../save/saveRuntime';
import { captureSave } from '../save/snapshot';
import { emitAction } from '../input/actions';
import { playerTelemetry, trailerTelemetry } from '../vehicles/playerTelemetry';
import { requestTeleport } from '../vehicles/teleport';
import { getWorldMap } from '../world/map';
import { useDebugStore } from '../store/debugStore';
import { DebugPanel } from './DebugPanel';
import { placeRigInBay, teleportToJobTrailer } from './missionDebug';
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
      missions,
      economy,
      economyApi,
      save: { capture: captureSave, now: saveNow, wipe: wipeSave },
      teleportToJobTrailer,
      placeRigInBay,
      emitAction,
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

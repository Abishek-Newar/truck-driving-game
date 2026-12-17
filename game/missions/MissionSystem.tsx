'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { useMissionStore, type MissionHudState } from '../store/missionStore';
import { useUiStore } from '../store/uiStore';
import { onGameEvent } from '../systems/events';
import { playerTelemetry, trailerTelemetry } from '../vehicles/playerTelemetry';
import {
  handleCoupled,
  handleImpact,
  handleUncoupled,
  initMissions,
  missions,
  missionTimeLeft,
  tickMissions,
  type WorldSnapshot,
} from './missionRuntime';

const HUD_INTERVAL = 1 / 15;

const snapshot: WorldSnapshot = {
  truck: { x: 0, z: 0, kmh: 0 },
  trailer: { x: 0, z: 0, heading: 0, coupled: false, upY: 1 },
};

function readSnapshot(): WorldSnapshot {
  const p = playerTelemetry;
  const t = trailerTelemetry;
  snapshot.truck.x = p.x;
  snapshot.truck.z = p.z;
  snapshot.truck.kmh = p.forwardKmh;
  snapshot.trailer.x = t.x;
  snapshot.trailer.z = t.z;
  snapshot.trailer.heading = t.heading;
  snapshot.trailer.coupled = t.coupled;
  snapshot.trailer.upY = t.upY;
  return snapshot;
}

/** Wires the mission runtime to world events and the frame loop; publishes the HUD store. */
export function MissionSystem() {
  const hudTimer = useRef(0);
  const publishedVersion = useRef(-1);

  useEffect(() => {
    initMissions(Date.now());
    const offs = [
      onGameEvent('trailerCoupled', () => handleCoupled()),
      onGameEvent('trailerUncoupled', () => handleUncoupled(readSnapshot())),
      onGameEvent('truckImpact', ({ force }) => handleImpact(force)),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    tickMissions(dt, readSnapshot(), useUiStore.getState().jobBoardOpen);
    hudTimer.current += dt;
    if (hudTimer.current < HUD_INTERVAL) return;
    hudTimer.current = 0;
    publishedVersion.current = publishHud(publishedVersion.current);
  });

  return null;
}

/** Pushes changed values to the store; lists only when the runtime's version moved. */
function publishHud(lastVersion: number): number {
  const m = missions.mission;
  const left = missionTimeLeft();
  const dock = missions.dock;
  const next: Partial<MissionHudState> = {
    stage: m?.stage ?? null,
    distanceM: m && missions.route ? Math.round(missions.route.length / 10) * 10 : null,
    timeLeftS: left === null ? null : Math.round(left),
    damagePct: m ? Math.round(m.damage * 100) : 0,
  };
  if (missions.version !== lastVersion) {
    next.money = missions.money;
    next.offers = missions.offers;
    next.job = m?.job ?? null;
    next.lastResult = missions.lastResult;
  }

  const prev = useMissionStore.getState();
  const pickup = pickupDistances(prev.pickupDistance);
  if (pickup) next.pickupDistance = pickup;
  const dockHud = dock && {
    along: Math.round(dock.along * 10) / 10,
    lateral: Math.round(dock.lateral * 10) / 10,
    yawDeg: Math.round((dock.yawError * 180) / Math.PI),
    inBay: dock.inBay,
  };
  const p = prev.dock;
  const dockChanged =
    !p !== !dockHud ||
    (p &&
      dockHud &&
      (p.along !== dockHud.along ||
        p.lateral !== dockHud.lateral ||
        p.yawDeg !== dockHud.yawDeg ||
        p.inBay !== dockHud.inBay));
  if (dockChanged) next.dock = dockHud;

  const keys = Object.keys(next) as (keyof MissionHudState)[];
  if (keys.some((k) => prev[k] !== next[k])) useMissionStore.setState(next);
  return missions.version;
}

/** New distances object only when a rounded value changed. */
function pickupDistances(prev: Record<string, number>): Record<string, number> | null {
  const out: Record<string, number> = {};
  let differs = Object.keys(prev).length !== missions.pickupDistance.size;
  for (const [id, d] of missions.pickupDistance) {
    const v = Math.round(d / 10) * 10;
    out[id] = v;
    if (prev[id] !== v) differs = true;
  }
  return differs ? out : null;
}

'use client';

import {
  useBeforePhysicsStep,
  useRapier,
  type RapierCollider,
  type RapierRigidBody,
} from '@react-three/rapier';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import type { Object3D } from 'three';
import { tuning } from '../config/tuning';
import { onAction } from '../input/actions';
import { readVehicleInput } from '../input/vehicleInput';
import { useGameStore } from '../store/gameStore';
import { useTrailerStore, type TrailerHudState } from '../store/trailerStore';
import { useVehicleStore } from '../store/vehicleStore';
import { emitGameEvent } from '../systems/events';
import { gearLabel } from './gearbox';
import { playerTelemetry, trailerTelemetry } from './playerTelemetry';
import {
  createRig,
  disposeRig,
  loadTrailer,
  placeParkedTrailer,
  resetRig,
  restoreRig,
  stepRig,
  teleportRig,
  toggleCoupling,
  type Rig,
} from './rig';
import { parkedTrailerSpawn, truckSpawn, type SpawnPoint } from './spawn';
import { playerModifiers } from './playerModifiers';
import { takeRestoreRequest, takeTeleport, takeTrailerRequest } from './teleport';
import { createTrailerVehicle, type TrailerTelemetry } from './trailerPhysics';
import { createTruckVehicle, type VehicleInput } from './truckPhysics';
import { syncWheelVisuals } from './wheelVisuals';

const HUD_INTERVAL = 1 / 15;
/** Articulation (rad) above which the HUD warns about a jackknife. */
const JACKKNIFE_WARNING = (60 * Math.PI) / 180;
/** Show coupling guidance when the kingpin is this close (m). */
const HITCH_GUIDE_RANGE = 30;

export interface RigRefs {
  truckBody: RefObject<RapierRigidBody | null>;
  trailerBody: RefObject<RapierRigidBody | null>;
  legs: RefObject<RapierCollider | null>;
  truckWheels: RefObject<(Object3D | null)[]>;
  trailerWheels: RefObject<(Object3D | null)[]>;
}

/**
 * Wires the framework-agnostic rig (tractor + trailer + hitch) into R3F: physics in the
 * fixed step, visuals and throttled HUD updates per rendered frame.
 */
/**
 * `respawnBelowY`: below this height (sea, or out of the world) the rig is put back at
 * `spawn`; a parked trailer goes back to its start spot.
 */
export function useRigController(
  refs: RigRefs,
  spawn: SpawnPoint,
  trailerGap: number,
  respawnBelowY: number,
): void {
  const { world } = useRapier();
  const rigRef = useRef<Rig | null>(null);
  const inputRef = useRef<VehicleInput>({ throttle: 0, brake: 0, steer: 0, handbrake: false });
  const hudTimer = useRef(0);

  useEffect(() => {
    const truckBody = refs.truckBody.current;
    const trailerBody = refs.trailerBody.current;
    const legs = refs.legs.current;
    if (!truckBody || !trailerBody || !legs) return;
    const truck = createTruckVehicle(world, truckBody, tuning, playerTelemetry);
    const trailer = createTrailerVehicle(world, trailerBody, legs, tuning);
    const rig = createRig(world, truck, trailer, trailerTelemetry);
    rigRef.current = rig;
    useGameStore.setState({ ready: true });
    return () => {
      useGameStore.setState({ ready: false });
      rigRef.current = null;
      disposeRig(rig);
    };
  }, [world, refs]);

  useEffect(() => {
    const offs = [
      onAction('resetVehicle', () => {
        if (rigRef.current) resetRig(rigRef.current);
      }),
      onAction('toggleCoupling', () => {
        if (!rigRef.current) return;
        const result = toggleCoupling(rigRef.current, tuning);
        if (result === 'coupled') emitGameEvent('trailerCoupled', {});
        if (result === 'uncoupled') emitGameEvent('trailerUncoupled', {});
      }),
      onAction('toggleReverseAssist', () => {
        trailerTelemetry.assistEnabled = !trailerTelemetry.assistEnabled;
      }),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  useBeforePhysicsStep((w) => {
    const rig = rigRef.current;
    if (!rig) return;
    const restore = takeRestoreRequest();
    if (restore) restoreRig(rig, restore);
    const tp = takeTeleport();
    if (tp) teleportRig(rig, { x: tp.x, y: tp.y, z: tp.z }, tp.yaw);
    const load = takeTrailerRequest();
    if (load) {
      const p = load.place;
      loadTrailer(rig, load.cargoMassKg, p && { x: p.x, y: p.y, z: p.z }, p?.yaw);
    }
    rig.opts.powerScale = playerModifiers.power;
    rig.opts.brakeScale = playerModifiers.brake;
    rig.opts.maxSpeedKmh = playerModifiers.maxKmh;
    const event = stepRig(rig, readVehicleInput(inputRef.current), w.timestep, tuning);
    if (event === 'coupled') emitGameEvent('trailerCoupled', {});

    const fallY = Math.max(tuning.stability.fallResetY, respawnBelowY);
    if (rig.truck.body.translation().y < fallY) {
      const p = truckSpawn(spawn).position;
      resetRig(rig, { x: p[0], y: p[1], z: p[2] });
    }
    if (!rig.joint && rig.trailer.body.translation().y < fallY) {
      const p = parkedTrailerSpawn(spawn, trailerGap).position;
      placeParkedTrailer(rig, { x: p[0], y: p[1], z: p[2] }, spawn.yaw);
    }
  });

  useFrame((_, delta) => {
    const rig = rigRef.current;
    if (!rig) return;
    syncWheelVisuals(
      rig.truck.controller,
      rig.truck.wheels,
      refs.truckWheels.current,
      tuning.suspension.restLength,
    );
    syncWheelVisuals(
      rig.trailer.controller,
      rig.trailer.wheels,
      refs.trailerWheels.current,
      tuning.trailer.suspensionRestLength,
    );

    hudTimer.current += delta;
    if (hudTimer.current < HUD_INTERVAL) return;
    hudTimer.current = 0;
    publishHud(rig);
  });
}

function publishHud(rig: Rig): void {
  const t = rig.truck.telemetry;
  const vehicle = {
    speedKmh: Math.round(Math.abs(t.forwardKmh)),
    gear: gearLabel(t.gear),
    rpm: Math.round(t.rpm / 25) * 25,
  };
  const prevVehicle = useVehicleStore.getState();
  if (
    prevVehicle.speedKmh !== vehicle.speedKmh ||
    prevVehicle.gear !== vehicle.gear ||
    prevVehicle.rpm !== vehicle.rpm
  ) {
    useVehicleStore.setState(vehicle);
  }

  const tt = rig.telemetry;
  const trailer = {
    coupled: tt.coupled,
    canCouple: tt.canCouple,
    assistEnabled: tt.assistEnabled,
    assistActive: tt.assistActive,
    jackknifeWarning: tt.coupled && Math.abs(tt.articulation) >= JACKKNIFE_WARNING,
    ...hitchGuide(tt),
  };
  const prev = useTrailerStore.getState();
  if ((Object.keys(trailer) as (keyof typeof trailer)[]).some((k) => prev[k] !== trailer[k])) {
    useTrailerStore.setState(trailer);
  }
}

/** Coupling guidance while a parked trailer is close: rounded so the HUD rarely re-renders. */
function hitchGuide(
  tt: TrailerTelemetry,
): Pick<TrailerHudState, 'hitchDistance' | 'hitchLateral' | 'hitchAhead'> {
  if (tt.coupled || tt.hitchDistance > HITCH_GUIDE_RANGE) {
    return { hitchDistance: null, hitchLateral: 0, hitchAhead: false };
  }
  const d = tt.hitchDistance;
  return {
    hitchDistance: d >= 10 ? Math.round(d) : Math.round(d * 10) / 10,
    hitchLateral: Math.round(tt.hitchLateral * 10) / 10,
    hitchAhead: tt.hitchAlong > tuning.trailer.latchWindow,
  };
}

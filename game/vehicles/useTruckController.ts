'use client';

import type { RapierRigidBody } from '@react-three/rapier';
import { useBeforePhysicsStep, useRapier } from '@react-three/rapier';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import type { Object3D } from 'three';
import { truckDimensions, tuning } from '../config/tuning';
import { onAction } from '../input/actions';
import { readVehicleInput } from '../input/vehicleInput';
import { useGameStore } from '../store/gameStore';
import { useVehicleStore } from '../store/vehicleStore';
import { gearLabel } from './gearbox';
import { playerTelemetry } from './playerTelemetry';
import {
  createTruckVehicle,
  disposeTruckVehicle,
  resetTruck,
  stepTruck,
  type TruckVehicle,
  type VehicleInput,
} from './truckPhysics';

const HUD_INTERVAL = 1 / 15;
const [spawnX, spawnY, spawnZ] = truckDimensions.spawnPosition;
const SPAWN = { x: spawnX, y: spawnY, z: spawnZ };

/**
 * Wires the framework-agnostic truck physics into R3F:
 * physics in the fixed step, wheel visuals + throttled HUD updates per rendered frame.
 */
export function useTruckController(
  bodyRef: RefObject<RapierRigidBody | null>,
  wheelRefs: RefObject<(Object3D | null)[]>,
): void {
  const { world } = useRapier();
  const vehicleRef = useRef<TruckVehicle | null>(null);
  const inputRef = useRef<VehicleInput>({ throttle: 0, brake: 0, steer: 0, handbrake: false });
  const hudTimer = useRef(0);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const vehicle = createTruckVehicle(world, body, tuning, playerTelemetry);
    vehicleRef.current = vehicle;
    useGameStore.setState({ ready: true });
    return () => {
      useGameStore.setState({ ready: false });
      vehicleRef.current = null;
      disposeTruckVehicle(world, vehicle);
    };
  }, [world, bodyRef]);

  useEffect(
    () =>
      onAction('resetVehicle', () => {
        if (vehicleRef.current) resetTruck(vehicleRef.current);
      }),
    [],
  );

  useBeforePhysicsStep((w) => {
    const vehicle = vehicleRef.current;
    if (!vehicle) return;
    stepTruck(vehicle, readVehicleInput(inputRef.current), w.timestep, tuning);
    if (vehicle.body.translation().y < tuning.stability.fallResetY) resetTruck(vehicle, SPAWN);
  });

  useFrame((_, delta) => {
    const vehicle = vehicleRef.current;
    if (!vehicle) return;
    syncWheelVisuals(vehicle, wheelRefs.current);

    hudTimer.current += delta;
    if (hudTimer.current < HUD_INTERVAL) return;
    hudTimer.current = 0;
    publishHud(vehicle);
  });
}

function syncWheelVisuals(vehicle: TruckVehicle, wheels: (Object3D | null)[]): void {
  const { controller } = vehicle;
  vehicle.wheels.forEach((spec, i) => {
    const wheel = wheels[i];
    if (!wheel) return;
    const suspension = controller.wheelSuspensionLength(i) ?? tuning.suspension.restLength;
    wheel.position.set(spec.position.x, spec.position.y - suspension, spec.position.z);
    wheel.rotation.y = controller.wheelSteering(i) ?? 0;
    const spinner = wheel.children[0];
    if (spinner) spinner.rotation.x = controller.wheelRotation(i) ?? 0;
  });
}

function publishHud(vehicle: TruckVehicle): void {
  const t = vehicle.telemetry;
  const next = {
    speedKmh: Math.round(Math.abs(t.forwardKmh)),
    gear: gearLabel(t.gear),
    rpm: Math.round(t.rpm / 25) * 25,
  };
  const prev = useVehicleStore.getState();
  if (prev.speedKmh !== next.speedKmh || prev.gear !== next.gear || prev.rpm !== next.rpm) {
    useVehicleStore.setState(next);
  }
}

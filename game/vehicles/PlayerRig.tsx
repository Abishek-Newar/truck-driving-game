'use client';

import type { RapierCollider, RapierRigidBody } from '@react-three/rapier';
import { useMemo, useRef, type RefObject } from 'react';
import type { Group, Object3D } from 'three';
import { getPlayerSpawn, respawnBelowY, startTrailerGap } from '../world/spawn';
import { parkedTrailerSpawn, truckSpawn } from './spawn';
import { Trailer } from './Trailer';
import { Truck } from './Truck';
import { useRigController, type RigRefs } from './useRigController';

interface PlayerRigProps {
  /** Receives the tractor's visual root, used by the camera, sun and minimap. */
  truckVisualRef: RefObject<Group | null>;
  trailerVisualRef: RefObject<Group | null>;
}

/** The player's tractor and its semi-trailer (parked behind it at the start). */
export function PlayerRig({ truckVisualRef, trailerVisualRef }: PlayerRigProps) {
  const truckBody = useRef<RapierRigidBody>(null);
  const trailerBody = useRef<RapierRigidBody>(null);
  const legs = useRef<RapierCollider>(null);
  const truckWheels = useRef<(Object3D | null)[]>([]);
  const trailerWheels = useRef<(Object3D | null)[]>([]);

  const refs = useMemo<RigRefs>(
    () => ({ truckBody, trailerBody, legs, truckWheels, trailerWheels }),
    [],
  );
  const spawn = useMemo(() => getPlayerSpawn(), []);
  const truckStart = useMemo(() => truckSpawn(spawn), [spawn]);
  const trailerStart = useMemo(() => parkedTrailerSpawn(spawn, startTrailerGap), [spawn]);

  useRigController(refs, spawn, startTrailerGap, respawnBelowY);

  return (
    <>
      <Truck
        spawn={truckStart}
        bodyRef={truckBody}
        visualRef={truckVisualRef}
        wheelRefs={truckWheels}
      />
      <Trailer
        spawn={trailerStart}
        bodyRef={trailerBody}
        legsRef={legs}
        visualRef={trailerVisualRef}
        wheelRefs={trailerWheels}
      />
    </>
  );
}

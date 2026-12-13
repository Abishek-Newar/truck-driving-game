'use client';

import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { useRef, type RefObject } from 'react';
import type { Group, Object3D } from 'three';
import { truckDimensions } from '../config/tuning';
import { emitGameEvent } from '../systems/events';
import { TruckModel } from './TruckModel';
import { useTruckController } from './useTruckController';

interface TruckProps {
  /** Receives the truck's visual root (interpolated transform), used by the camera. */
  visualRef: RefObject<Group | null>;
}

/**
 * Physics body + visuals. Colliders are massless: mass, centre of mass and inertia
 * come from tuning (applied in truckPhysics), so they can be tweaked live.
 */
export function Truck({ visualRef }: TruckProps) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const wheelRefs = useRef<(Object3D | null)[]>([]);
  useTruckController(bodyRef, wheelRefs);

  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      position={[...truckDimensions.spawnPosition]}
      canSleep={false}
      ccd
      onContactForce={(e) => emitGameEvent('truckImpact', { force: e.totalForceMagnitude })}
    >
      <CuboidCollider args={[...truckDimensions.chassisHalfExtents]} density={0} />
      <CuboidCollider
        args={[...truckDimensions.cabHalfExtents]}
        position={[...truckDimensions.cabCenter]}
        density={0}
      />
      <group ref={visualRef}>
        <TruckModel wheelRefs={wheelRefs} />
      </group>
    </RigidBody>
  );
}

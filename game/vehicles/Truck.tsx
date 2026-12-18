'use client';

import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import type { RefObject } from 'react';
import type { Group, Object3D } from 'three';
import { truckDimensions } from '../config/tuning';
import { emitGameEvent } from '../systems/events';
import { collisionGroups } from './math';
import type { BodySpawn } from './spawn';
import { TruckModel } from './TruckModel';

interface TruckProps {
  spawn: BodySpawn;
  bodyRef: RefObject<RapierRigidBody | null>;
  /** Receives the truck's visual root (interpolated transform), used by the camera. */
  visualRef: RefObject<Group | null>;
  wheelRefs: RefObject<(Object3D | null)[]>;
}

/**
 * Tractor body + visuals. Colliders are massless: mass, centre of mass and inertia come
 * from tuning (applied in truckPhysics), so they can be tweaked live. The low chassis box
 * ignores the trailer so the tractor can back under it; the cab still collides with it.
 */
export function Truck({ spawn, bodyRef, visualRef, wheelRefs }: TruckProps) {
  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      position={spawn.position}
      rotation={spawn.rotation}
      canSleep={false}
      ccd
      onContactForce={(e) =>
        emitGameEvent('truckImpact', { force: e.totalForceMagnitude, source: 'truck' })
      }
    >
      <CuboidCollider
        args={[...truckDimensions.chassisHalfExtents]}
        density={0}
        collisionGroups={collisionGroups.tractorChassis}
      />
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

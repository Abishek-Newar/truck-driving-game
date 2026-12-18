'use client';

import {
  CuboidCollider,
  RigidBody,
  type RapierCollider,
  type RapierRigidBody,
} from '@react-three/rapier';
import type { RefObject } from 'react';
import type { Group, Object3D } from 'three';
import { trailerDimensions } from '../config/tuning';
import { emitGameEvent } from '../systems/events';
import { collisionGroups } from './math';
import type { BodySpawn } from './spawn';
import { TrailerModel } from './TrailerModel';

interface TrailerProps {
  spawn: BodySpawn;
  bodyRef: RefObject<RapierRigidBody | null>;
  legsRef: RefObject<RapierCollider | null>;
  visualRef: RefObject<Group | null>;
  wheelRefs: RefObject<(Object3D | null)[]>;
}

/** Semi-trailer body: cargo box + landing legs (raised/lowered by rig.ts), massless colliders. */
export function Trailer({ spawn, bodyRef, legsRef, visualRef, wheelRefs }: TrailerProps) {
  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      position={spawn.position}
      rotation={spawn.rotation}
      canSleep={false}
      onContactForce={(e) =>
        emitGameEvent('truckImpact', { force: e.totalForceMagnitude, source: 'trailer' })
      }
    >
      <CuboidCollider
        args={[...trailerDimensions.boxHalfExtents]}
        density={0}
        collisionGroups={collisionGroups.trailer}
      />
      <CuboidCollider
        ref={legsRef}
        args={[...trailerDimensions.legsHalfExtents]}
        position={[...trailerDimensions.legsCenter]}
        density={0}
        friction={1.2}
        collisionGroups={collisionGroups.trailer}
      />
      <group ref={visualRef}>
        <TrailerModel wheelRefs={wheelRefs} />
      </group>
    </RigidBody>
  );
}

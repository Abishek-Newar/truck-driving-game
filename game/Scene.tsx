'use client';

import { Physics } from '@react-three/rapier';
import { useRef } from 'react';
import type { Group } from 'three';
import { AudioSystem } from './audio/AudioSystem';
import { InputSystem } from './input/InputSystem';
import { useDebugStore } from './store/debugStore';
import { CameraRig } from './vehicles/CameraRig';
import { Truck } from './vehicles/Truck';
import { Environment } from './world/Environment';
import { Ground } from './world/Ground';
import { Obstacles } from './world/Obstacles';
import { Ramps } from './world/Ramps';

const PHYSICS_STEP = 1 / 60;

export function Scene() {
  const truckRef = useRef<Group>(null);
  const physicsDebug = useDebugStore((s) => s.physicsDebug);

  return (
    <>
      <InputSystem />
      <AudioSystem />
      <Environment follow={truckRef} />
      {/* Negative priority: physics + interpolation run before the camera each frame. */}
      <Physics timeStep={PHYSICS_STEP} updatePriority={-100} debug={physicsDebug}>
        <Ground />
        <Ramps />
        <Obstacles />
        <Truck visualRef={truckRef} />
      </Physics>
      <CameraRig target={truckRef} />
    </>
  );
}

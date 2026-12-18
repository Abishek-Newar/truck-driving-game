'use client';

import { Physics } from '@react-three/rapier';
import { useRef } from 'react';
import type { Group } from 'three';
import { AudioSystem } from './audio/AudioSystem';
import { EconomySystem } from './economy/EconomySystem';
import { InputSystem } from './input/InputSystem';
import { MissionSystem } from './missions/MissionSystem';
import { TargetMarker } from './missions/TargetMarker';
import { useDebugStore } from './store/debugStore';
import { CabMirrors } from './vehicles/CabMirrors';
import { CameraRig } from './vehicles/CameraRig';
import { PlayerRig } from './vehicles/PlayerRig';
import { Environment } from './world/Environment';
import { Water } from './world/Water';
import { WorldMap } from './world/WorldMap';

const PHYSICS_STEP = 1 / 60;

export function Scene() {
  const truckRef = useRef<Group>(null);
  const trailerRef = useRef<Group>(null);
  const physicsDebug = useDebugStore((s) => s.physicsDebug);

  return (
    <>
      <InputSystem />
      <AudioSystem />
      <Environment follow={truckRef} />
      {/* Negative priority: physics + interpolation run before the camera each frame. */}
      <Physics timeStep={PHYSICS_STEP} updatePriority={-100} debug={physicsDebug}>
        <WorldMap />
        <PlayerRig truckVisualRef={truckRef} trailerVisualRef={trailerRef} />
      </Physics>
      <Water />
      <MissionSystem />
      <EconomySystem />
      <TargetMarker />
      <CameraRig target={truckRef} />
      {/* After the camera rig, so the mirrors use this frame's truck pose. */}
      <CabMirrors target={truckRef} />
    </>
  );
}

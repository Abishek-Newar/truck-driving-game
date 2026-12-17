'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import { playerTelemetry } from '../vehicles/playerTelemetry';
import { missions } from './missionRuntime';

const BEAM_HEIGHT = 90;
const ARROW_HEIGHT = 9;
const TRAILER_COLOR = '#ffb703';
const BAY_COLOR = '#3ddc84';
/** Beam fades out as you get close, so it doesn't block the view while parking (m). */
const FADE_NEAR = 15;
const FADE_FAR = 80;
/** Footprint of the trailer's ideal spot in the delivery bay (m). */
const SPOT = { w: 2.7, l: 13.8 };

/**
 * A light beam and a bobbing arrow over the current mission target (the job trailer, or the
 * delivery bay, whose trailer spot is also painted green). Reads the mission runtime every
 * frame; no React state.
 */
export function TargetMarker() {
  const root = useRef<Group>(null);
  const arrow = useRef<Mesh>(null);
  const spot = useRef<Mesh>(null);
  const beamMat = useRef<MeshBasicMaterial>(null);
  const arrowMat = useRef<MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    const g = root.current;
    const target = missions.target;
    if (!g) return;
    g.visible = target !== null;
    if (!target) return;

    const bay = target.kind === 'bay';
    g.position.set(target.x, target.y, target.z);
    const color = bay ? BAY_COLOR : TRAILER_COLOR;
    beamMat.current?.color.set(color);
    arrowMat.current?.color.set(color);

    const d = Math.hypot(playerTelemetry.x - target.x, playerTelemetry.z - target.z);
    const fade = Math.min(1, Math.max(0, (d - FADE_NEAR) / (FADE_FAR - FADE_NEAR)));
    if (beamMat.current) beamMat.current.opacity = 0.06 + 0.5 * fade;

    const t = clock.elapsedTime;
    if (arrow.current) {
      arrow.current.position.y = ARROW_HEIGHT + Math.sin(t * 2.2) * 0.6;
      arrow.current.rotation.y = t * 1.5;
    }
    if (spot.current) {
      spot.current.visible = bay;
      spot.current.rotation.z = target.yaw;
    }
  });

  return (
    <group ref={root} visible={false}>
      <mesh position={[0, BEAM_HEIGHT / 2, 0]} renderOrder={10}>
        <cylinderGeometry args={[1.1, 1.1, BEAM_HEIGHT, 16, 1, true]} />
        <meshBasicMaterial ref={beamMat} transparent depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={arrow} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[1.1, 2.2, 4]} />
        <meshBasicMaterial ref={arrowMat} fog={false} />
      </mesh>
      <mesh ref={spot} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
        <planeGeometry args={[SPOT.w, SPOT.l]} />
        <meshBasicMaterial
          color={BAY_COLOR}
          transparent
          opacity={0.35}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-4}
        />
      </mesh>
    </group>
  );
}

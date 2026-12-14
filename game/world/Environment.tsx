'use client';

import { Sky } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import { Vector3, type DirectionalLight, type Object3D } from 'three';

const SUN_OFFSET = new Vector3(30, 55, -35);
const SHADOW_EXTENT = 60;
const SKY_SIZE = 5000;

/** Sky, fog and lights. The sun's shadow frustum follows the truck so shadows stay crisp. */
export function Environment({ follow }: { follow: RefObject<Object3D | null> }) {
  const sun = useRef<DirectionalLight>(null);
  const target = useRef(new Vector3());

  useFrame(() => {
    const light = sun.current;
    const obj = follow.current;
    if (!light || !obj) return;
    obj.getWorldPosition(target.current);
    light.position.copy(target.current).add(SUN_OFFSET);
    light.target.position.copy(target.current);
    light.target.updateMatrixWorld();
  });

  return (
    <>
      <color attach="background" args={['#a9c8e8']} />
      <fog attach="fog" args={['#a9c8e8', 250, 950]} />
      {/* The sky box must enclose the whole 2 km map (its default is ±500 m). */}
      <Sky
        distance={SKY_SIZE}
        sunPosition={SUN_OFFSET.toArray()}
        turbidity={3}
        rayleigh={1.5}
        mieCoefficient={0.004}
      />
      <hemisphereLight args={['#dfefff', '#5a6b4a', 1.2]} />
      <directionalLight
        ref={sun}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={1}
        shadow-camera-far={250}
      />
    </>
  );
}

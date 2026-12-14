'use client';

import { CuboidCollider, HeightfieldCollider, RigidBody } from '@react-three/rapier';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, MeshStandardMaterial } from 'three';
import { boundaryWalls, heightfieldArgs } from './map/colliders';
import { getWorldMap } from './map';
import { buildChunk, CHUNKS } from './map/terrainMesh';

/**
 * The ground: one Rapier heightfield for physics, drawn as CHUNKS × CHUNKS meshes so
 * off-screen chunks are culled. Flat-shaded for the low-poly look.
 */
export function Terrain() {
  const { geometries, material, args } = useMemo(() => {
    const { terrain } = getWorldMap();
    const geometries: BufferGeometry[] = [];
    for (let cj = 0; cj < CHUNKS; cj++) {
      for (let ci = 0; ci < CHUNKS; ci++) {
        const arrays = buildChunk(terrain, ci, cj);
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(arrays.positions, 3));
        g.setAttribute('color', new BufferAttribute(arrays.colors, 3));
        g.setIndex(new BufferAttribute(arrays.indices, 1));
        g.computeBoundingSphere();
        geometries.push(g);
      }
    }
    const material = new MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 1,
    });
    // The typings say number[], but Rapier takes (and prefers) a Float32Array.
    const [rows, cols, heights, scale] = heightfieldArgs(terrain);
    const args: [number, number, number[], { x: number; y: number; z: number }] = [
      rows,
      cols,
      heights as unknown as number[],
      scale,
    ];
    return { geometries, material, args };
  }, []);

  useEffect(
    () => () => {
      geometries.forEach((g) => g.dispose());
      material.dispose();
    },
    [geometries, material],
  );

  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <HeightfieldCollider args={args} friction={1} />
        {boundaryWalls.map((w, i) => (
          <CuboidCollider key={i} args={w.halfExtents} position={w.position} />
        ))}
      </RigidBody>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} material={material} receiveShadow />
      ))}
    </>
  );
}

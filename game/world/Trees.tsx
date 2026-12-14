'use client';

import { CylinderCollider, RigidBody } from '@react-three/rapier';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Matrix4, Quaternion, Vector3, type InstancedMesh } from 'three';
import { getWorldMap } from './map';
import type { Tree } from './map/scatter';

const TRUNK_RADIUS = 0.35;
const TRUNK_HEIGHT = 4;

/** Instanced low-poly trees (conifers and broadleaves) with static trunk colliders. */
export function Trees() {
  const { trees, conifers, broadleaves } = useMemo(() => {
    const trees = getWorldMap().trees;
    return {
      trees,
      conifers: trees.filter((t) => t.kind === 0),
      broadleaves: trees.filter((t) => t.kind === 1),
    };
  }, []);

  return (
    <>
      {/* One fixed body, one trunk collider per tree */}
      <RigidBody type="fixed" colliders={false}>
        {trees.map((t, i) => (
          <CylinderCollider
            key={i}
            args={[(TRUNK_HEIGHT * t.scale) / 2, TRUNK_RADIUS * t.scale]}
            position={[t.x, t.y + (TRUNK_HEIGHT * t.scale) / 2, t.z]}
          />
        ))}
      </RigidBody>
      <TreeLayer trees={conifers} y={1.2} castShadow>
        <cylinderGeometry args={[0.18, 0.3, 2.4, 6]} />
        <meshStandardMaterial color="#5a4330" flatShading />
      </TreeLayer>
      <TreeLayer trees={conifers} y={5.2} castShadow>
        <coneGeometry args={[2.2, 7, 7]} />
        <meshStandardMaterial color="#2f5d3a" flatShading />
      </TreeLayer>
      <TreeLayer trees={broadleaves} y={1.6} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 3.2, 6]} />
        <meshStandardMaterial color="#5f4632" flatShading />
      </TreeLayer>
      <TreeLayer trees={broadleaves} y={4.6} castShadow>
        <icosahedronGeometry args={[2.6, 0]} />
        <meshStandardMaterial color="#4f7a3a" flatShading />
      </TreeLayer>
    </>
  );
}

function TreeLayer({
  trees,
  y,
  castShadow,
  children,
}: {
  trees: Tree[];
  y: number;
  castShadow?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const p = new Vector3();
    const s = new Vector3();
    trees.forEach((t, i) => {
      q.setFromAxisAngle(new Vector3(0, 1, 0), (t.x * 0.37 + t.z * 0.11) % (Math.PI * 2));
      s.setScalar(t.scale);
      p.set(t.x, t.y + y * t.scale, t.z);
      mesh.setMatrixAt(i, m.compose(p, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [trees, y]);

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, trees.length]}
      castShadow={castShadow}
      receiveShadow
    >
      {children}
    </instancedMesh>
  );
}

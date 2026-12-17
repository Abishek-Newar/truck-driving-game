'use client';

import { ConeCollider, CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { getWorldMap } from './map';
import { DOCK_LENGTH, DOCK_WIDTH } from './map/docks';
import type { DockDef, ShapeDef } from './map/mapData';
import type { ResolvedSite } from './map/network';

const PAD_LIFT = 0.05;
const DOCK_PAINT = '#f2c230';
/** Low striped curb behind each bay's back line (visual only). */
const CURB = { w: 3.2, h: 0.25, d: 0.4 };

/** Every site: concrete pad, props (with colliders), dock bays and a name sign. */
export function Sites() {
  const { sites } = getWorldMap().network;
  return (
    <>
      {sites.map((site) => (
        <Site key={site.id} site={site} />
      ))}
    </>
  );
}

function Site({ site }: { site: ResolvedSite }) {
  const [w, d] = site.size;
  return (
    <RigidBody
      type="fixed"
      colliders={false}
      position={[site.center[0], site.elevation, site.center[1]]}
      rotation={[0, site.yaw, 0]}
    >
      <mesh position={[0, PAD_LIFT, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial
          color={site.padColor}
          roughness={1}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      {site.shapes.map((s, i) => (
        <Shape key={i} shape={s} />
      ))}
      {site.docks.map((dock, i) => (
        <DockBay key={i} dock={dock} />
      ))}
      <Sign name={site.name} position={[-w / 2 + 6, 0, d / 2 - 6]} />
    </RigidBody>
  );
}

function Shape({ shape }: { shape: ShapeDef }) {
  const [sw, sh, sd] = shape.size;
  const y = (shape.y ?? 0) + sh / 2;
  const position: [number, number, number] = [shape.at[0], y, shape.at[1]];
  const solid = shape.solid ?? true;
  const r = sw / 2;
  return (
    <group position={position} rotation={[0, shape.yaw ?? 0, 0]}>
      <mesh castShadow receiveShadow>
        {shape.kind === 'box' && <boxGeometry args={[sw, sh, sd]} />}
        {shape.kind === 'cylinder' && <cylinderGeometry args={[r, r, sh, 12]} />}
        {shape.kind === 'cone' && <coneGeometry args={[r, sh, 9]} />}
        <meshStandardMaterial color={shape.color} flatShading roughness={0.8} />
      </mesh>
      {solid && shape.kind === 'box' && <CuboidCollider args={[sw / 2, sh / 2, sd / 2]} />}
      {solid && shape.kind === 'cylinder' && <CylinderCollider args={[sh / 2, r]} />}
      {solid && shape.kind === 'cone' && <ConeCollider args={[sh / 2, r]} />}
    </group>
  );
}

/**
 * Painted trailer bay: side lines, a back line and a curb behind it. Open at the front
 * (local +Z), where the trailer backs in from; see world/map/docks.ts.
 */
function DockBay({ dock }: { dock: DockDef }) {
  const line = 0.2;
  const y = PAD_LIFT + 0.02;
  const back = -DOCK_LENGTH / 2;
  return (
    <group position={[dock.at[0], 0, dock.at[1]]} rotation={[0, dock.yaw, 0]}>
      {[
        [DOCK_WIDTH / 2, 0, line, DOCK_LENGTH],
        [-DOCK_WIDTH / 2, 0, line, DOCK_LENGTH],
        [0, back, DOCK_WIDTH, line],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x!, y, z!]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[sx!, sz!]} />
          <meshStandardMaterial
            color={DOCK_PAINT}
            roughness={0.9}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      ))}
      <mesh position={[0, PAD_LIFT + CURB.h / 2, back - CURB.d / 2 - 0.2]} receiveShadow>
        <boxGeometry args={[CURB.w, CURB.h, CURB.d]} />
        <meshStandardMaterial color={DOCK_PAINT} roughness={0.8} />
      </mesh>
    </group>
  );
}

function Sign({ name, position }: { name: string; position: [number, number, number] }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1f4f7a';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 112);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 256, 66, 470);
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [name]);
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={position}>
      {[-3.6, 3.6].map((x) => (
        <mesh key={x} position={[x, 2.5, 0]} castShadow>
          <boxGeometry args={[0.25, 5, 0.25]} />
          <meshStandardMaterial color="#6b6f75" />
        </mesh>
      ))}
      <mesh position={[0, 5.2, 0]} castShadow>
        <boxGeometry args={[8, 2, 0.2]} />
        <meshStandardMaterial attach="material-0" color="#1f4f7a" />
        <meshStandardMaterial attach="material-1" color="#1f4f7a" />
        <meshStandardMaterial attach="material-2" color="#1f4f7a" />
        <meshStandardMaterial attach="material-3" color="#1f4f7a" />
        <meshStandardMaterial attach="material-4" map={texture} />
        <meshStandardMaterial attach="material-5" map={texture} />
      </mesh>
      <CuboidCollider args={[4, 1, 0.1]} position={[0, 5.2, 0]} />
    </group>
  );
}

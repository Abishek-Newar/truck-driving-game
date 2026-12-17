'use client';

import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { CargoDef } from '../missions/cargo';

const W = 1024;
const H = 128;

/** Cargo name painted along both sides of the trailer box (trailer space). */
export function TrailerCargoLabel({
  cargo,
  halfWidth,
  length,
}: {
  cargo: CargoDef;
  halfWidth: number;
  length: number;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = cargo.color;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 76px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cargo.name.toUpperCase(), W / 2, H / 2 + 4, W - 60);
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [cargo]);
  useEffect(() => () => texture.dispose(), [texture]);

  const height = (length * H) / W;
  return (
    <>
      {[1, -1].map((s) => (
        <mesh
          key={s}
          position={[s * (halfWidth + 0.02), 0.3, 0]}
          rotation={[0, (s * Math.PI) / 2, 0]}
        >
          <planeGeometry args={[length, height]} />
          <meshStandardMaterial map={texture} roughness={0.8} />
        </mesh>
      ))}
    </>
  );
}

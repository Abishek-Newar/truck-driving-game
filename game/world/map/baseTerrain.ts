import { SEA_LEVEL } from './mapData';
import { fbm, smoothstep } from './noise';

/**
 * Natural terrain before roads and pads are cut in: rolling hills, a higher ridge to the
 * north, mountains along the west, east and north edges, and the sea along the south.
 */
export function baseHeight(x: number, z: number): number {
  let h = 7 + 8 * fbm(x / 380, z / 380, 11, 4);

  const north = smoothstep(150, 650, z);
  h += north * (14 + 12 * fbm(x / 220, z / 220, 23, 3));

  const edge = Math.max(Math.abs(x), z);
  h += smoothstep(790, 975, edge) * (70 + 20 * fbm(x / 150, z / 150, 5, 2));

  const sea = smoothstep(-760, -880, z);
  return h * (1 - sea) + (SEA_LEVEL - 8) * sea;
}

/** Average of baseHeight over a disc, for picking gentle road and site elevations. */
export function averageBaseHeight(x: number, z: number, radius: number): number {
  let sum = baseHeight(x, z);
  let n = 1;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    sum += baseHeight(x + Math.cos(a) * radius, z + Math.sin(a) * radius);
    n++;
  }
  return sum / n;
}

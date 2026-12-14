import { MAP_HALF_SIZE, SEA_LEVEL } from './mapData';
import { fbm } from './noise';
import { CELL_SIZE, CELLS, SHOULDER, VERTS, type Terrain } from './terrain';

/** Render arrays for one square chunk of the terrain (no three.js here). */
export interface MeshArrays {
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

export const CHUNK_CELLS = 50;
export const CHUNKS = CELLS / CHUNK_CELLS;

type RGB = [number, number, number];
/** sRGB hex → linear RGB (three.js treats vertex colours as linear). */
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h: number): RGB => [
  toLinear(((h >> 16) & 255) / 255),
  toLinear(((h >> 8) & 255) / 255),
  toLinear((h & 255) / 255),
];
const GRASS = hex(0x6f8f55);
const GRASS_DRY = hex(0x8e9a5c);
const ROCK = hex(0x7d7a72);
const SAND = hex(0xcdbb8a);
const SEABED = hex(0x8a7d5c);
const VERGE = hex(0x9a9272);

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function vertexColor(terrain: Terrain, i: number, j: number): RGB {
  const v = j * VERTS + i;
  const h = terrain.heights[v]!;
  const x = -MAP_HALF_SIZE + i * CELL_SIZE;
  const z = -MAP_HALF_SIZE + j * CELL_SIZE;
  const hl = terrain.heights[j * VERTS + Math.max(0, i - 1)]!;
  const hr = terrain.heights[j * VERTS + Math.min(CELLS, i + 1)]!;
  const hd = terrain.heights[Math.max(0, j - 1) * VERTS + i]!;
  const hu = terrain.heights[Math.min(CELLS, j + 1) * VERTS + i]!;
  const slope = Math.hypot(hr - hl, hu - hd) / (2 * CELL_SIZE);

  let c = mix(GRASS, GRASS_DRY, Math.max(0, Math.min(1, 0.5 + fbm(x / 90, z / 90, 3, 2))));
  c = mix(c, ROCK, Math.max(0, Math.min(1, (slope - 0.45) * 3)));
  if (h < SEA_LEVEL + 2.5) c = mix(SAND, SEABED, Math.max(0, Math.min(1, (SEA_LEVEL - h) / 4)));
  const clear = terrain.clearance[v]!;
  if (clear < SHOULDER + 1) c = mix(c, VERGE, 0.75);
  return c;
}

export function buildChunk(terrain: Terrain, ci: number, cj: number): MeshArrays {
  const n = CHUNK_CELLS + 1;
  const positions = new Float32Array(n * n * 3);
  const colors = new Float32Array(n * n * 3);
  for (let b = 0; b < n; b++) {
    for (let a = 0; a < n; a++) {
      const i = ci * CHUNK_CELLS + a;
      const j = cj * CHUNK_CELLS + b;
      const k = (b * n + a) * 3;
      positions[k] = -MAP_HALF_SIZE + i * CELL_SIZE;
      positions[k + 1] = terrain.heights[j * VERTS + i]!;
      positions[k + 2] = -MAP_HALF_SIZE + j * CELL_SIZE;
      const [r, g, bl] = vertexColor(terrain, i, j);
      colors[k] = r;
      colors[k + 1] = g;
      colors[k + 2] = bl;
    }
  }
  // Split each cell along the (i+1, j)–(i, j+1) diagonal, like Rapier's heightfield.
  const indices = new Uint32Array(CHUNK_CELLS * CHUNK_CELLS * 6);
  let t = 0;
  for (let b = 0; b < CHUNK_CELLS; b++) {
    for (let a = 0; a < CHUNK_CELLS; a++) {
      const p00 = b * n + a;
      const p10 = p00 + 1;
      const p01 = p00 + n;
      const p11 = p01 + 1;
      indices.set([p00, p01, p10, p10, p01, p11], t);
      t += 6;
    }
  }
  return { positions, colors, indices };
}

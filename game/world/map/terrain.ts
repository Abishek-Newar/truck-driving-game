import { baseHeight } from './baseTerrain';
import { MAP_HALF_SIZE } from './mapData';
import type { RoadNetwork } from './network';
import { smoothstep } from './noise';

/**
 * The terrain heightfield: natural terrain with every road and site pad cut in.
 * Inside a road corridor the ground equals the road profile (flat across, smooth along),
 * then blends back to the hills over `BLEND` metres.
 *
 * Grid: (CELLS + 1)² vertices, `CELL_SIZE` apart, row-major with rows along Z:
 * index = iz * VERTS + ix, x = -MAP_HALF_SIZE + ix * CELL_SIZE.
 */

export const CELLS = 500;
export const VERTS = CELLS + 1;
export const CELL_SIZE = (MAP_HALF_SIZE * 2) / CELLS;

/** Flat verge each side of a road / around a pad (m). Wide enough that the terrain
 *  triangles never poke through the road ribbon. */
export const SHOULDER = 6;
/** Distance over which cut-ins blend back to the natural terrain (m). */
export const BLEND = 30;

export interface Terrain {
  heights: Float32Array;
  /** How far each vertex is from the nearest road edge / pad edge (m); negative = on it. */
  clearance: Float32Array;
  /** 0..1 how much each vertex was flattened by a road or pad. */
  flatten: Float32Array;
  /** Height on the physics surface (same triangles as the Rapier heightfield). */
  heightAt(x: number, z: number): number;
}

interface Stamp {
  /** Max stamp weight (0..1): how much the natural terrain is replaced. */
  weight: Float32Array;
  /** Blend accumulators for the stamped height: Σ b·h and Σ b. */
  hsum: Float64Array;
  bsum: Float64Array;
  clearance: Float32Array;
}

/** Edge distances below this count as "on the surface" when blending (m). */
const EDGE_EPS = 0.05;

function stampWeight(d: number, flatRadius: number): number {
  if (d <= flatRadius) return 1;
  return 1 - smoothstep(flatRadius, flatRadius + BLEND, d);
}

/**
 * Add one source (a road or a pad) at vertex `v`. Sources blend by inverse squared
 * distance to their edge, so on a road's own surface that road dominates, and where two
 * roads diverge on different grades the ground eases between them instead of stepping.
 */
function add(st: Stamp, v: number, weight: number, height: number, edgeDist: number): void {
  if (edgeDist < st.clearance[v]!) st.clearance[v] = edgeDist;
  if (weight <= 0) return;
  if (weight > st.weight[v]!) st.weight[v] = weight;
  const e = Math.max(edgeDist, EDGE_EPS);
  const b = weight / (e * e);
  st.hsum[v]! += b * height;
  st.bsum[v]! += b;
}

function range(min: number, max: number): [number, number] {
  const lo = Math.max(0, Math.floor((min + MAP_HALF_SIZE) / CELL_SIZE));
  const hi = Math.min(CELLS, Math.ceil((max + MAP_HALF_SIZE) / CELL_SIZE));
  return [lo, hi];
}

function stampRoads(st: Stamp, network: RoadNetwork): void {
  const n = VERTS * VERTS;
  // Per road, each vertex takes its height from the NEAREST segment (taking any segment
  // in reach would copy heights from metres along a sloping road and bury the ribbon).
  const bestD = new Float32Array(n).fill(Number.POSITIVE_INFINITY);
  const bestH = new Float32Array(n);
  const touched: number[] = [];
  for (const road of network.roads) {
    const flat = road.halfWidth + SHOULDER;
    const reach = flat + BLEND;
    const { samples } = road;
    for (let k = 0; k < samples.length - 1; k++) {
      const a = samples[k]!;
      const b = samples[k + 1]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz || 1;
      const [i0, i1] = range(Math.min(a.x, b.x) - reach, Math.max(a.x, b.x) + reach);
      const [j0, j1] = range(Math.min(a.z, b.z) - reach, Math.max(a.z, b.z) + reach);
      for (let j = j0; j <= j1; j++) {
        const z = -MAP_HALF_SIZE + j * CELL_SIZE;
        for (let i = i0; i <= i1; i++) {
          const x = -MAP_HALF_SIZE + i * CELL_SIZE;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
          const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
          const v = j * VERTS + i;
          if (d > reach || d >= bestD[v]!) continue;
          if (bestD[v] === Number.POSITIVE_INFINITY) touched.push(v);
          bestD[v] = d;
          bestH[v] = a.y + (b.y - a.y) * t;
        }
      }
    }
    for (const v of touched) {
      const d = bestD[v]!;
      add(st, v, stampWeight(d, flat), bestH[v]!, d - road.halfWidth);
      bestD[v] = Number.POSITIVE_INFINITY;
    }
    touched.length = 0;
  }
}

function stampPads(st: Stamp, network: RoadNetwork): void {
  for (const site of network.sites) {
    const [w, d] = site.size;
    const hw = w / 2;
    const hd = d / 2;
    const reach = Math.hypot(hw, hd) + SHOULDER + BLEND;
    const [cx, cz] = site.center;
    const cos = Math.cos(site.yaw);
    const sin = Math.sin(site.yaw);
    const [i0, i1] = range(cx - reach, cx + reach);
    const [j0, j1] = range(cz - reach, cz + reach);
    for (let j = j0; j <= j1; j++) {
      const z = -MAP_HALF_SIZE + j * CELL_SIZE - cz;
      for (let i = i0; i <= i1; i++) {
        const x = -MAP_HALF_SIZE + i * CELL_SIZE - cx;
        // Into pad space (inverse yaw rotation).
        const u = x * cos - z * sin;
        const v = x * sin + z * cos;
        const ox = Math.max(0, Math.abs(u) - hw);
        const oz = Math.max(0, Math.abs(v) - hd);
        const out = Math.hypot(ox, oz);
        if (out > SHOULDER + BLEND) continue;
        add(st, j * VERTS + i, stampWeight(out, SHOULDER), site.elevation, out);
      }
    }
  }
}

export function buildTerrain(network: RoadNetwork): Terrain {
  const n = VERTS * VERTS;
  const st: Stamp = {
    weight: new Float32Array(n),
    hsum: new Float64Array(n),
    bsum: new Float64Array(n),
    clearance: new Float32Array(n).fill(Number.POSITIVE_INFINITY),
  };
  stampPads(st, network);
  stampRoads(st, network);

  const heights = new Float32Array(n);
  for (let j = 0; j < VERTS; j++) {
    const z = -MAP_HALF_SIZE + j * CELL_SIZE;
    for (let i = 0; i < VERTS; i++) {
      const v = j * VERTS + i;
      const w = st.weight[v]!;
      const base = baseHeight(-MAP_HALF_SIZE + i * CELL_SIZE, z);
      const stamped = w > 0 ? st.hsum[v]! / st.bsum[v]! : base;
      heights[v] = base * (1 - w) + stamped * w;
    }
  }

  return {
    heights,
    clearance: st.clearance,
    flatten: st.weight,
    heightAt: (x, z) => sampleHeight(heights, x, z),
  };
}

/**
 * Height on the triangulated surface. Each cell is split along the diagonal from
 * (ix + 1, iz) to (ix, iz + 1): that is how Rapier triangulates its heightfield (checked by
 * raycasts), and the render mesh uses the same split.
 */
export function sampleHeight(heights: Float32Array, x: number, z: number): number {
  const gx = Math.min(CELLS - 1e-6, Math.max(0, (x + MAP_HALF_SIZE) / CELL_SIZE));
  const gz = Math.min(CELLS - 1e-6, Math.max(0, (z + MAP_HALF_SIZE) / CELL_SIZE));
  const i = Math.floor(gx);
  const j = Math.floor(gz);
  const fx = gx - i;
  const fz = gz - j;
  const h00 = heights[j * VERTS + i]!;
  const h10 = heights[j * VERTS + i + 1]!;
  const h01 = heights[(j + 1) * VERTS + i]!;
  const h11 = heights[(j + 1) * VERTS + i + 1]!;
  if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
  return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}

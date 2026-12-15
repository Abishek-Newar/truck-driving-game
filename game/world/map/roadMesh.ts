import type { RoadNetwork, ResolvedRoad } from './network';
import type { Terrain } from './terrain';

/**
 * Ribbons for road surfaces and markings. Every vertex sits a few cm above the terrain
 * surface itself (the same triangles the wheels drive on), so a ribbon can't be buried
 * where two roads meet or where the 4 m terrain cells cut a corner.
 */
export interface Ribbon {
  positions: Float32Array;
  indices: Uint32Array;
}

const SURFACE_LIFT = 0.06;
const MARKING_LIFT = 0.09;
/** Max spacing of ribbon vertices across the road (m); terrain cells are 4 m. */
const ACROSS_STEP = 2;
/** Minimum ribbon clearance above the terrain anywhere on a triangle (m). */
const MIN_CLEARANCE = 0.03;
/** Barycentric sample grid per triangle for the settle pass. */
const SETTLE_GRID = 4;
const MARK_WIDTH = 0.18;
const DASH = 3;
const GAP = 6;

class RibbonBuilder {
  private pos: number[] = [];
  private idx: number[] = [];

  constructor(private readonly terrain: Terrain) {}

  /** Strip between offsets `left`..`right` (m, across the road) over samples [from, to]. */
  strip(road: ResolvedRoad, from: number, to: number, left: number, right: number, lift: number) {
    const base = this.pos.length / 3;
    const cols = Math.max(1, Math.ceil((right - left) / ACROSS_STEP));
    const row = cols + 1;
    for (let k = from; k <= to; k++) {
      const s = road.samples[k]!;
      const nx = s.tz;
      const nz = -s.tx;
      for (let c = 0; c <= cols; c++) {
        const off = left + ((right - left) * c) / cols;
        const x = s.x + nx * off;
        const z = s.z + nz * off;
        this.pos.push(x, this.terrain.heightAt(x, z) + lift, z);
      }
    }
    for (let k = 0; k < to - from; k++) {
      for (let c = 0; c < cols; c++) {
        const a = base + k * row + c;
        const b = a + row;
        // Winding chosen so the face points up whichever way the road runs.
        this.idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  build(): Ribbon {
    const positions = new Float32Array(this.pos);
    const indices = new Uint32Array(this.idx);
    settle(positions, indices, this.terrain);
    settle(positions, indices, this.terrain);
    return { positions, indices };
  }
}

/**
 * Where terrain creases (junctions, cell diagonals) rise between ribbon vertices, raise
 * the triangle's vertices until every sampled point clears the terrain.
 */
function settle(pos: Float32Array, idx: Uint32Array, terrain: Terrain): void {
  const n = SETTLE_GRID;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]! * 3;
    const b = idx[t + 1]! * 3;
    const c = idx[t + 2]! * 3;
    let deficit = 0;
    for (let u = 0; u <= n; u++) {
      for (let v = 0; v <= n - u; v++) {
        const w = n - u - v;
        const x = (pos[a]! * u + pos[b]! * v + pos[c]! * w) / n;
        const y = (pos[a + 1]! * u + pos[b + 1]! * v + pos[c + 1]! * w) / n;
        const z = (pos[a + 2]! * u + pos[b + 2]! * v + pos[c + 2]! * w) / n;
        deficit = Math.max(deficit, terrain.heightAt(x, z) + MIN_CLEARANCE - y);
      }
    }
    if (deficit > 0) {
      pos[a + 1]! += deficit;
      pos[b + 1]! += deficit;
      pos[c + 1]! += deficit;
    }
  }
}

function dashes(b: RibbonBuilder, road: ResolvedRoad, offset: number): void {
  const { samples } = road;
  let k = 0;
  while (k < samples.length - 1) {
    const start = k;
    const s0 = samples[k]!.s;
    while (k < samples.length - 1 && samples[k]!.s - s0 < DASH) k++;
    b.strip(road, start, k, offset - MARK_WIDTH / 2, offset + MARK_WIDTH / 2, MARKING_LIFT);
    const g0 = samples[k]!.s;
    while (k < samples.length - 1 && samples[k]!.s - g0 < GAP) k++;
  }
}

export function buildRoadRibbons(
  network: RoadNetwork,
  terrain: Terrain,
): {
  asphalt: Ribbon;
  dirt: Ribbon;
  markings: Ribbon;
} {
  const asphalt = new RibbonBuilder(terrain);
  const dirt = new RibbonBuilder(terrain);
  const marks = new RibbonBuilder(terrain);
  network.roads.forEach((road, n) => {
    const last = road.samples.length - 1;
    const hw = road.halfWidth;
    // Tiny per-road lift so overlapping ribbons at junctions don't flicker.
    const lift = SURFACE_LIFT + (n % 5) * 0.004;
    if (road.def.kind === 'dirt') {
      dirt.strip(road, 0, last, -hw, hw, lift);
      return;
    }
    asphalt.strip(road, 0, last, -hw, hw, lift);
    if (road.def.kind === 'highway') {
      for (const edge of [-hw + 0.5, hw - 0.5]) {
        marks.strip(road, 0, last, edge - MARK_WIDTH / 2, edge + MARK_WIDTH / 2, MARKING_LIFT);
      }
    }
    dashes(marks, road, 0);
  });
  return { asphalt: asphalt.build(), dirt: dirt.build(), markings: marks.build() };
}

import type { RoadNetwork, ResolvedRoad } from './network';

/** Flat ribbons for road surfaces and markings, sitting just above the terrain. */
export interface Ribbon {
  positions: Float32Array;
  indices: Uint32Array;
}

const SURFACE_LIFT = 0.06;
const MARKING_LIFT = 0.08;
const MARK_WIDTH = 0.18;
const DASH = 3;
const GAP = 6;

class RibbonBuilder {
  private pos: number[] = [];
  private idx: number[] = [];

  /** Strip between offsets `left`..`right` (m, across the road) over samples [from, to]. */
  strip(road: ResolvedRoad, from: number, to: number, left: number, right: number, lift: number) {
    const base = this.pos.length / 3;
    for (let k = from; k <= to; k++) {
      const s = road.samples[k]!;
      const nx = s.tz;
      const nz = -s.tx;
      this.pos.push(s.x + nx * left, s.y + lift, s.z + nz * left);
      this.pos.push(s.x + nx * right, s.y + lift, s.z + nz * right);
    }
    for (let k = 0; k < to - from; k++) {
      const a = base + k * 2;
      // Winding chosen so the face points up whichever way the road runs.
      this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  build(): Ribbon {
    return { positions: new Float32Array(this.pos), indices: new Uint32Array(this.idx) };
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

export function buildRoadRibbons(network: RoadNetwork): {
  asphalt: Ribbon;
  dirt: Ribbon;
  markings: Ribbon;
} {
  const asphalt = new RibbonBuilder();
  const dirt = new RibbonBuilder();
  const marks = new RibbonBuilder();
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

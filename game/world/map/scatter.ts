import { MAP_HALF_SIZE, SEA_LEVEL } from './mapData';
import { createRng, fbm } from './noise';
import { CELL_SIZE, VERTS, type Terrain } from './terrain';

/** A tree: position, size and kind (0 = conifer, 1 = broadleaf). */
export interface Tree {
  x: number;
  y: number;
  z: number;
  scale: number;
  kind: 0 | 1;
}

const SPACING = 11;
/** Keep this far from road edges and pads (m). */
const MIN_CLEARANCE = 7;
const MAX_SLOPE = 0.75;
const MAX_HEIGHT = 75;

/** Seeded scatter: forest patches from noise plus a few lone trees, never on roads or pads. */
export function scatterTrees(terrain: Terrain): Tree[] {
  const rng = createRng(1234);
  const trees: Tree[] = [];
  const half = MAP_HALF_SIZE - 15;
  for (let z = -half; z <= half; z += SPACING) {
    for (let x = -half; x <= half; x += SPACING) {
      const px = x + (rng() - 0.5) * SPACING * 0.9;
      const pz = z + (rng() - 0.5) * SPACING * 0.9;
      const forest = fbm(px / 260, pz / 260, 77, 3);
      const lone = rng() < 0.025;
      if (forest < 0.12 && !lone) continue;
      if (forest >= 0.12 && rng() > 0.35 + forest) continue;

      const i = Math.round((px + MAP_HALF_SIZE) / CELL_SIZE);
      const j = Math.round((pz + MAP_HALF_SIZE) / CELL_SIZE);
      if (terrain.clearance[j * VERTS + i]! < MIN_CLEARANCE) continue;
      const y = terrain.heightAt(px, pz);
      if (y < SEA_LEVEL + 2 || y > MAX_HEIGHT) continue;
      const slope =
        Math.hypot(
          terrain.heightAt(px + 2, pz) - terrain.heightAt(px - 2, pz),
          terrain.heightAt(px, pz + 2) - terrain.heightAt(px, pz - 2),
        ) / 4;
      if (slope > MAX_SLOPE) continue;

      const conifer = fbm(px / 140, pz / 140, 91, 2) + (y > 30 ? 0.5 : 0) > -0.1;
      trees.push({ x: px, y, z: pz, scale: 0.8 + rng() * 0.6, kind: conifer ? 0 : 1 });
    }
  }
  return trees;
}

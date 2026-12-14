import { MAP_HALF_SIZE } from './mapData';
import { CELLS, VERTS, type Terrain } from './terrain';

/**
 * Rapier wants the heights column-major with rows along Z (index = iz + ix * VERTS);
 * our grid is row-major (index = iz * VERTS + ix). Checked against raycasts.
 */
export function rapierHeights(terrain: Terrain): Float32Array {
  const out = new Float32Array(VERTS * VERTS);
  for (let iz = 0; iz < VERTS; iz++) {
    for (let ix = 0; ix < VERTS; ix++) out[iz + ix * VERTS] = terrain.heights[iz * VERTS + ix]!;
  }
  return out;
}

/** Heightfield collider arguments: [rows, cols, heights, scale]. */
export function heightfieldArgs(terrain: Terrain) {
  const size = MAP_HALF_SIZE * 2;
  return [CELLS, CELLS, rapierHeights(terrain), { x: size, y: 1, z: size }] as const;
}

type V3 = [number, number, number];
const WALL = MAP_HALF_SIZE - 5;

/** Invisible walls just inside the map edge (backup for the edge mountains and the sea). */
export const boundaryWalls: { position: V3; halfExtents: V3 }[] = [
  { position: [WALL, 50, 0], halfExtents: [1, 150, WALL] },
  { position: [-WALL, 50, 0], halfExtents: [1, 150, WALL] },
  { position: [0, 50, WALL], halfExtents: [WALL, 150, 1] },
  { position: [0, 50, -WALL], halfExtents: [WALL, 150, 1] },
];

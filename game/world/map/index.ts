import type { SpawnPoint } from '../../vehicles/spawn';
import { spawnOffset, spawnSite } from './mapData';
import { buildNetwork, type RoadNetwork } from './network';
import { scatterTrees, type Tree } from './scatter';
import { buildTerrain, type Terrain } from './terrain';

export interface WorldMap {
  network: RoadNetwork;
  terrain: Terrain;
  trees: Tree[];
  spawn: SpawnPoint;
}

let cached: WorldMap | null = null;

/** Builds the map once (about 0.1 s) and caches it. Deterministic: same map every load. */
export function getWorldMap(): WorldMap {
  if (cached) return cached;
  const network = buildNetwork();
  const terrain = buildTerrain(network);
  const trees = scatterTrees(terrain);
  const home = network.siteById.get(spawnSite);
  if (!home) throw new Error(`Spawn site ${spawnSite} missing`);
  const spawn: SpawnPoint = {
    position: [home.center[0] + spawnOffset[0], home.elevation, home.center[1] + spawnOffset[1]],
    yaw: home.yaw,
  };
  cached = { network, terrain, trees, spawn };
  return cached;
}

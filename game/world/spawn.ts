import { getWorldMap } from './map';
import { SEA_LEVEL } from './map/mapData';
import type { SpawnPoint } from '../vehicles/spawn';

/** Where the player starts and respawns: inside the Home Yard, facing its north gate. */
export function getPlayerSpawn(): SpawnPoint {
  return getWorldMap().spawn;
}

/** Gap between the tractor's fifth wheel and the parked trailer's kingpin at the start (m). */
export const startTrailerGap = 14;

/** Below this height the rig is in the sea (or fell out of the world) and is respawned. */
export const respawnBelowY = SEA_LEVEL - 2.5;

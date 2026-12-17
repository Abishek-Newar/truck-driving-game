import { trailerDimensions, truckDimensions } from '../config/tuning';

export type Vec3 = [number, number, number];

export interface SpawnPoint {
  /** Ground point under the tractor (m). */
  position: Vec3;
  /** Heading (rad), 0 = facing +Z. */
  yaw: number;
}

export interface BodySpawn {
  position: Vec3;
  rotation: Vec3;
}

/** Drop height of the tractor body above the ground (it settles at about 1.1 m). */
const TRUCK_HEIGHT = 1.2;
/** Trailer body centre above the ground while standing on its legs. */
export const PARKED_TRAILER_HEIGHT = 2.95;

export function truckSpawn(spawn: SpawnPoint): BodySpawn {
  const [x, y, z] = spawn.position;
  return { position: [x, y + TRUCK_HEIGHT, z], rotation: [0, spawn.yaw, 0] };
}

/** A trailer parked straight behind the tractor, `gap` metres from its fifth wheel. */
export function parkedTrailerSpawn(spawn: SpawnPoint, gap: number): BodySpawn {
  const [x, y, z] = spawn.position;
  const back = truckDimensions.fifthWheel[2] - trailerDimensions.kingpin[2] - gap;
  return {
    position: [
      x + Math.sin(spawn.yaw) * back,
      y + PARKED_TRAILER_HEIGHT,
      z + Math.cos(spawn.yaw) * back,
    ],
    rotation: [0, spawn.yaw, 0],
  };
}

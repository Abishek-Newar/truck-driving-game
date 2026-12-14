import { MAP_HALF_SIZE } from '../../world/map/mapData';

/** Size of the pre-rendered map image (px). About 2 m per pixel. */
export const MAP_IMAGE_SIZE = 1024;
export const PX_PER_M = MAP_IMAGE_SIZE / (MAP_HALF_SIZE * 2);

/**
 * World (x, z) → map image pixels, north (+Z) up. World +X is the truck's left when it
 * faces north, i.e. west, so it is drawn to the LEFT: image x decreases as world x grows.
 */
export function toMapX(x: number): number {
  return (MAP_HALF_SIZE - x) * PX_PER_M;
}
export function toMapY(z: number): number {
  return (MAP_HALF_SIZE - z) * PX_PER_M;
}

/**
 * Canvas rotation that turns a world heading (yaw, 0 = +Z, toward +X positive) into
 * "pointing up" on the map. On the image a heading of `yaw` points at angle -yaw from up.
 */
export function headingOnMap(yaw: number): number {
  return -yaw;
}

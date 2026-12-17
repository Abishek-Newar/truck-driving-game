import type { ResolvedSite } from './network';

/** Painted bay size (m): width and length. The trailer's rear goes to the bay's back line. */
export const DOCK_WIDTH = 4.2;
export const DOCK_LENGTH = 18;
/** Trailer centre sits this far from the bay centre, toward the back line (m). */
const TRAILER_REAR_GAP = 1;
const TRAILER_HALF_LENGTH = 6.8;
export const DOCK_TRAILER_OFFSET = DOCK_LENGTH / 2 - TRAILER_REAR_GAP - TRAILER_HALF_LENGTH;

/**
 * A bay in world space. `yaw` is the heading of a trailer parked in it (its front, the
 * open end of the bay); the back line is behind it.
 */
export interface DockPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Site-space (x, z) → world (x, z) for a site rotated by `yaw` (three.js Y rotation). */
export function siteToWorld(site: ResolvedSite, x: number, z: number): [number, number] {
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  return [site.center[0] + x * c + z * s, site.center[1] - x * s + z * c];
}

/** Centre of the painted bay. */
export function dockWorld(site: ResolvedSite, index: number): DockPose {
  const dock = site.docks[index];
  if (!dock) throw new Error(`${site.id} has no dock ${index}`);
  const [x, z] = siteToWorld(site, dock.at[0], dock.at[1]);
  return { x, y: site.elevation, z, yaw: site.yaw + dock.yaw };
}

/** Where a trailer parked in the bay has its centre (ground height `y`). */
export function dockTrailerPose(site: ResolvedSite, index: number): DockPose {
  const bay = dockWorld(site, index);
  return {
    ...bay,
    x: bay.x - Math.sin(bay.yaw) * DOCK_TRAILER_OFFSET,
    z: bay.z - Math.cos(bay.yaw) * DOCK_TRAILER_OFFSET,
  };
}

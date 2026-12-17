import type { Tuning } from '../config/tuning';
import type { DockPose } from '../world/map/docks';

export interface TrailerPose {
  x: number;
  z: number;
  heading: number;
}

/** How well a trailer sits in a bay. Errors are in bay space, relative to the ideal pose. */
export interface DockFit {
  /** Toward the open end of the bay (m). */
  along: number;
  /** Toward the bay's left (m, + = trailer's left when parked). */
  lateral: number;
  /** Trailer heading minus bay heading (rad, wrapped). */
  yawError: number;
  inBay: boolean;
  /** 0..1, 1 = dead centre and square. */
  accuracy: number;
}

export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Compares a trailer (box centre and heading) with the ideal parked pose for a bay. */
export function dockFit(trailer: TrailerPose, ideal: DockPose, cfg: Tuning['missions']): DockFit {
  const dx = trailer.x - ideal.x;
  const dz = trailer.z - ideal.z;
  const s = Math.sin(ideal.yaw);
  const c = Math.cos(ideal.yaw);
  // Bay forward = (sin, cos); bay left (+X in vehicle space) = (cos, -sin).
  const along = dx * s + dz * c;
  const lateral = dx * c - dz * s;
  const yawError = wrapAngle(trailer.heading - ideal.yaw);

  const yawTol = (cfg.dockYawDeg * Math.PI) / 180;
  const nl = Math.abs(lateral) / cfg.dockLateral;
  const na = Math.abs(along) / cfg.dockAlong;
  const ny = Math.abs(yawError) / yawTol;
  const inBay = nl <= 1 && na <= 1 && ny <= 1;
  const accuracy = inBay ? Math.max(0, 1 - (0.4 * nl + 0.3 * na + 0.3 * ny)) : 0;
  return { along, lateral, yawError, inBay, accuracy };
}

/** One-shot teleport requests (dev tools), consumed by the rig controller's physics step. */
export interface TeleportTarget {
  x: number;
  /** Ground height at the target (m). */
  y: number;
  z: number;
  yaw: number;
}

let pending: TeleportTarget | null = null;

export function requestTeleport(target: TeleportTarget): void {
  pending = target;
}

export function takeTeleport(): TeleportTarget | null {
  const t = pending;
  pending = null;
  return t;
}

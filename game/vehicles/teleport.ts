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

/**
 * One-shot trailer change from gameplay (missions): load it with `cargoMassKg` and, with
 * `place`, park it there (uncoupling it first). Applied in the rig's next physics step.
 */
export interface TrailerRequest {
  cargoMassKg: number;
  /** Ground point and heading for the trailer's centre. */
  place?: TeleportTarget;
}

let pendingTrailer: TrailerRequest | null = null;

export function requestTrailer(request: TrailerRequest): void {
  pendingTrailer = request;
}

export function takeTrailerRequest(): TrailerRequest | null {
  const r = pendingTrailer;
  pendingTrailer = null;
  return r;
}

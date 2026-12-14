import type { RigidBody, Rotation, Vector } from '@dimforge/rapier3d-compat';

/** Small, allocation-light math helpers shared by the vehicle physics (Rapier types only). */

export function rotate(q: Rotation, v: Vector): Vector {
  // v' = v + 2w(q x v) + 2(q x (q x v))
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

/** Body-space point → world space. */
export function toWorld(body: RigidBody, local: Vector): Vector {
  const p = rotate(body.rotation(), local);
  const t = body.translation();
  return { x: p.x + t.x, y: p.y + t.y, z: p.z + t.z };
}

/** Heading around world Y (rad). 0 = facing +Z, positive toward +X (the truck's left). */
export function yawOf(q: Rotation): number {
  const f = rotate(q, { x: 0, y: 0, z: 1 });
  return Math.atan2(f.x, f.z);
}

/** Yaw-only rotation quaternion. */
export function yawQuat(yaw: number): Rotation {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}

/** Wraps an angle to (-π, π]. */
export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function moveTowards(current: number, target: number, maxDelta: number): number {
  const d = target - current;
  return Math.abs(d) <= maxDelta ? target : current + Math.sign(d) * maxDelta;
}

/** Box inertia (width, height, length in m) scaled, applied with a custom centre of mass. */
export function setBoxMass(
  body: RigidBody,
  mass: number,
  centerOfMass: readonly [number, number, number],
  inertiaScale: number,
  box: { w: number; h: number; l: number },
): void {
  const k = (mass / 12) * inertiaScale;
  const { w, h, l } = box;
  const [cx, cy, cz] = centerOfMass;
  body.setAdditionalMassProperties(
    mass,
    { x: cx, y: cy, z: cz },
    { x: k * (h * h + l * l), y: k * (w * w + l * l), z: k * (w * w + h * h) },
    { x: 0, y: 0, z: 0, w: 1 },
    true,
  );
}

/**
 * Collision groups: membership in the high 16 bits, filter in the low 16.
 * The tractor's low chassis box never touches the trailer body, so the tractor can
 * back under a parked trailer; the cab still collides with it.
 */
const ALL = 0xffff;
const TRACTOR_CHASSIS = 1 << 1;
const TRAILER = 1 << 2;
export const collisionGroups = {
  tractorChassis: (TRACTOR_CHASSIS << 16) | (ALL & ~TRAILER),
  trailer: (TRAILER << 16) | (ALL & ~TRACTOR_CHASSIS),
  /** Member of nothing, filters nothing: ignored by contacts and raycasts. */
  none: 0,
} as const;

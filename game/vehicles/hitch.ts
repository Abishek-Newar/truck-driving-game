import {
  JointAxesMask,
  JointData,
  type ImpulseJoint,
  type RigidBody,
  type Vector,
  type World,
} from '@dimforge/rapier3d-compat';
import { trailerDimensions, truckDimensions, type Tuning } from '../config/tuning';
import { toWorld, wrapAngle, yawOf } from './math';

/**
 * Fifth wheel ↔ kingpin coupling. The joint locks all translation and roll, leaving yaw
 * (articulation) and pitch (crests and dips) free, like a real fifth wheel.
 */

const [fx, fy, fz] = truckDimensions.fifthWheel;
const [kx, ky, kz] = trailerDimensions.kingpin;
export const FIFTH_WHEEL: Vector = { x: fx, y: fy, z: fz };
export const KINGPIN: Vector = { x: kx, y: ky, z: kz };

/** Joint X axis = the vehicles' forward axis, so locking AngX locks roll. */
const JOINT_AXIS: Vector = { x: 0, y: 0, z: 1 };
const LOCKED_AXES =
  JointAxesMask.LinX | JointAxesMask.LinY | JointAxesMask.LinZ | JointAxesMask.AngX;

export function fifthWheelWorld(tractor: RigidBody): Vector {
  return toWorld(tractor, FIFTH_WHEEL);
}

export function kingpinWorld(trailer: RigidBody): Vector {
  return toWorld(trailer, KINGPIN);
}

/** Trailer heading minus tractor heading (rad), wrapped to (-π, π]. */
export function articulationAngle(tractor: RigidBody, trailer: RigidBody): number {
  return wrapAngle(yawOf(trailer.rotation()) - yawOf(tractor.rotation()));
}

/** True when the kingpin sits over the fifth wheel, lined up and slow enough to couple. */
export function canCouple(tractor: RigidBody, trailer: RigidBody, cfg: Tuning['trailer']): boolean {
  const a = fifthWheelWorld(tractor);
  const b = kingpinWorld(trailer);
  if (Math.hypot(a.x - b.x, a.z - b.z) > cfg.couplingRange) return false;
  if (Math.abs(a.y - b.y) > cfg.couplingMaxHeightDiff) return false;
  const yawDiff = Math.abs(articulationAngle(tractor, trailer));
  if (yawDiff > (cfg.couplingMaxYawDeg * Math.PI) / 180) return false;
  const v = tractor.linvel();
  return Math.hypot(v.x, v.z) * 3.6 <= cfg.maxCoupleKmh;
}

/**
 * Snaps the trailer so the kingpin sits exactly on the fifth wheel (a correction under a
 * metre, which avoids a violent joint yank), then joins the bodies.
 */
export function coupleBodies(world: World, tractor: RigidBody, trailer: RigidBody): ImpulseJoint {
  const a = fifthWheelWorld(tractor);
  const b = kingpinWorld(trailer);
  const t = trailer.translation();
  trailer.setTranslation({ x: t.x + a.x - b.x, y: t.y + a.y - b.y, z: t.z + a.z - b.z }, true);
  trailer.setLinvel(tractor.linvel(), true);
  trailer.setAngvel({ x: 0, y: 0, z: 0 }, true);

  const data = JointData.generic(FIFTH_WHEEL, KINGPIN, JOINT_AXIS, LOCKED_AXES);
  const joint = world.createImpulseJoint(data, tractor, trailer, true);
  // Tractor and trailer overlap around the fifth wheel: never let them collide.
  joint.setContactsEnabled(false);
  return joint;
}

export function uncoupleBodies(world: World, joint: ImpulseJoint): void {
  world.removeImpulseJoint(joint, true);
}

/**
 * Soft stop past the jackknife angle: an equal and opposite yaw torque on both bodies.
 * Needed because tractor–trailer contacts are disabled while coupled.
 */
export function applyJackknifeStop(
  tractor: RigidBody,
  trailer: RigidBody,
  articulation: number,
  dt: number,
  cfg: Tuning['trailer'],
): void {
  const limit = (cfg.jackknifeAngleDeg * Math.PI) / 180;
  const over = Math.abs(articulation) - limit;
  if (over <= 0) return;
  const sign = Math.sign(articulation);
  const relRate = trailer.angvel().y - tractor.angvel().y;
  // Only damp motion that makes the jackknife worse.
  const closing = relRate * sign > 0 ? relRate : 0;
  const torque = -sign * cfg.jackknifeStiffness * over - cfg.jackknifeDamping * closing;
  const impulse = torque * dt;
  trailer.applyTorqueImpulse({ x: 0, y: impulse, z: 0 }, true);
  tractor.applyTorqueImpulse({ x: 0, y: -impulse, z: 0 }, true);
}

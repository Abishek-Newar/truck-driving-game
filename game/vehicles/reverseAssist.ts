import type { Tuning } from '../config/tuning';
import { clamp } from './math';
import { maxSteerAngle } from './truckPhysics';

/**
 * Trailer reverse assist: while reversing, the steer input picks the trailer's angle
 * instead of the front wheels. Left input swings the trailer's tail toward the tractor's left.
 *
 * Kinematic model (hitch over the rear axles), reversing at speed u, articulation
 * θ = trailer yaw − tractor yaw, front-wheel angle δ:
 *     dθ/ds = sin θ / L2 + tan δ / L1        (per metre travelled)
 * Choosing tan δ = L1 · (−k(θ − θ*) − sin θ / L2) makes θ converge to θ* at rate k per metre,
 * independent of speed.
 */

export interface AssistGeometry {
  /** Tractor wheelbase: front axle to rear tandem (m). */
  tractorWheelbase: number;
  /** Kingpin to the trailer's axle group (m). */
  trailerWheelbase: number;
}

/** Target articulation (rad) for a steer input in -1..1. */
export function assistTargetAngle(steer: number, cfg: Tuning['reverseAssist']): number {
  return -clamp(steer, -1, 1) * ((cfg.maxAngleDeg * Math.PI) / 180);
}

/**
 * Steer command (-1..1, the same scale as VehicleInput.steer) that drives the articulation
 * toward the angle selected by `steerInput`.
 */
export function reverseAssistSteer(
  steerInput: number,
  articulation: number,
  absKmh: number,
  geometry: AssistGeometry,
  tuning: Tuning,
): number {
  const target = assistTargetAngle(steerInput, tuning.reverseAssist);
  const { tractorWheelbase: l1, trailerWheelbase: l2 } = geometry;
  const tanDelta =
    l1 * (-tuning.reverseAssist.gain * (articulation - target) - Math.sin(articulation) / l2);
  const delta = Math.atan(tanDelta);
  return clamp(delta / maxSteerAngle(absKmh, tuning.steering), -1, 1);
}

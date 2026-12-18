import type { Tuning } from '../config/tuning';
import { getCargo } from './cargo';
import type { DockFit } from './docking';
import type { Job } from './jobs';

/**
 * The active delivery, as plain data with pure transitions. MissionSystem.tsx feeds it
 * world events; nothing here knows about React, three or Rapier.
 *
 * toPickup: the loaded trailer waits at the pickup bay (the clock starts on coupling).
 * hauling:  coupled to the job trailer, heading for the delivery bay.
 * detached: uncoupled away from the delivery bay; couple again to carry on.
 */
export type MissionStage = 'toPickup' | 'hauling' | 'detached';

export interface ActiveMission {
  job: Job;
  stage: MissionStage;
  /** Game time (s) when the job trailer was first coupled: the delivery clock. */
  startedAt: number | null;
  /** Cargo damage, 0..1. */
  damage: number;
  /** The trailer is lying on its side (rollover damage is taken once per tip). */
  tipped: boolean;
}

export interface DeliveryResult {
  jobId: string;
  cargoId: string;
  base: number;
  damage: number;
  damageCut: number;
  lateMin: number;
  lateCut: number;
  accuracy: number;
  bonus: number;
  total: number;
}

type MissionTuning = Tuning['missions'];

export function startMission(job: Job): ActiveMission {
  return { job, stage: 'toPickup', startedAt: null, damage: 0, tipped: false };
}

/** Coupling the job trailer starts the delivery clock (the drive to the pickup is free). */
export function onCoupled(m: ActiveMission, time: number): ActiveMission {
  if (m.stage === 'hauling') return m;
  return { ...m, stage: 'hauling', startedAt: m.startedAt ?? time };
}

/**
 * Uncoupling either completes the job (trailer in the delivery bay) or leaves it waiting
 * to be picked up again.
 */
export function onUncoupled(
  m: ActiveMission,
  fit: DockFit | null,
  time: number,
  cfg: MissionTuning,
): { mission: ActiveMission | null; result: DeliveryResult | null } {
  if (m.stage === 'hauling' && fit?.inBay) {
    const elapsed = time - (m.startedAt ?? time);
    return { mission: null, result: payout(m, elapsed, fit.accuracy, cfg) };
  }
  if (m.stage === 'hauling') return { mission: { ...m, stage: 'detached' }, result: null };
  return { mission: m, result: null };
}

/**
 * A hit of `force` newtons (Rapier contact force) on the truck or trailer. Only counts
 * while hauling: a parked trailer's legs report its weight as contact force.
 */
export function onImpact(
  m: ActiveMission,
  force: number,
  cfg: MissionTuning,
  damageScale = 1,
): ActiveMission {
  if (m.stage !== 'hauling' || force <= cfg.impactThreshold) return m;
  const fragility = getCargo(m.job.cargoId).fragility;
  const added = (force - cfg.impactThreshold) * cfg.damagePerNewton * fragility * damageScale;
  return { ...m, damage: Math.min(1, m.damage + added) };
}

/** Called every frame with whether the trailer is upright. */
export function onTrailerUpright(
  m: ActiveMission,
  upright: boolean,
  cfg: MissionTuning,
  damageScale = 1,
): ActiveMission {
  if (!upright && !m.tipped && m.stage !== 'toPickup') {
    const damage = Math.min(1, m.damage + cfg.rolloverDamage * damageScale);
    return { ...m, tipped: true, damage };
  }
  if (upright && m.tipped) return { ...m, tipped: false };
  return m;
}

/** Seconds left on the delivery clock (negative when late), or null before pickup. */
export function timeLeft(m: ActiveMission, time: number): number | null {
  return m.startedAt === null ? null : m.job.timeLimitS - (time - m.startedAt);
}

export function payout(
  m: ActiveMission,
  elapsedS: number,
  accuracy: number,
  cfg: MissionTuning,
): DeliveryResult {
  const base = m.job.pay;
  const damageCut = Math.round(base * m.damage);
  const lateMin = Math.max(0, (elapsedS - m.job.timeLimitS) / 60);
  const lateFrac = Math.min(cfg.maxLatePenalty, lateMin * cfg.latePenaltyPerMin);
  const lateCut = Math.round((base - damageCut) * lateFrac);
  const bonus = Math.round(base * cfg.parkingBonus * accuracy);
  return {
    jobId: m.job.id,
    cargoId: m.job.cargoId,
    base,
    damage: m.damage,
    damageCut,
    lateMin,
    lateCut,
    accuracy,
    bonus,
    total: base - damageCut - lateCut + bonus,
  };
}

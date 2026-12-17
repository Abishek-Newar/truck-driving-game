import { create } from 'zustand';
import type { Job } from '../missions/jobs';
import type { DeliveryResult, MissionStage } from '../missions/missionMachine';

/** HUD-facing mission state. Written at a throttled rate by MissionSystem. */
export interface MissionHudState {
  money: number;
  offers: Job[];
  /** Driving distance to each offer's pickup (m), by job id; missing until computed. */
  pickupDistance: Record<string, number>;
  job: Job | null;
  stage: MissionStage | null;
  /** Route distance to the current target (m, rounded). */
  distanceM: number | null;
  /** Delivery clock (s, negative when late); null before pickup. */
  timeLeftS: number | null;
  /** Cargo damage, whole percent. */
  damagePct: number;
  /** Docking guide near the delivery bay (rounded), else null. */
  dock: { along: number; lateral: number; yawDeg: number; inBay: boolean } | null;
  lastResult: DeliveryResult | null;
}

export const useMissionStore = create<MissionHudState>(() => ({
  money: 0,
  offers: [],
  pickupDistance: {},
  job: null,
  stage: null,
  distanceM: null,
  timeLeftS: null,
  damagePct: 0,
  dock: null,
  lastResult: null,
}));

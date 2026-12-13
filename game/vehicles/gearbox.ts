import type { Tuning } from '../config/tuning';

/** 0 = reverse, 1..N = forward gears. */
export type GearIndex = number;

export interface GearboxState {
  gear: GearIndex;
  /** Seconds remaining in the current shift (drive force is cut while > 0). */
  shiftTimer: number;
}

export function createGearboxState(): GearboxState {
  return { gear: 1, shiftTimer: 0 };
}

/**
 * Automatic gear selection with hysteresis.
 * `forwardKmh` is signed along the truck's forward axis.
 */
export function updateGearbox(
  state: GearboxState,
  forwardKmh: number,
  wantsReverse: boolean,
  dt: number,
  cfg: Tuning['gearbox'],
): void {
  state.shiftTimer = Math.max(0, state.shiftTimer - dt);

  if (wantsReverse) {
    if (state.gear !== 0) shiftTo(state, 0, cfg);
    return;
  }
  if (state.gear === 0) {
    shiftTo(state, 1, cfg);
    return;
  }

  const top = cfg.ratios.length;
  const upAt = cfg.upshiftKmh[state.gear - 1];
  const downAt = cfg.upshiftKmh[state.gear - 2];

  if (state.gear < top && upAt !== undefined && forwardKmh > upAt) {
    shiftTo(state, state.gear + 1, cfg);
  } else if (state.gear > 1 && downAt !== undefined && forwardKmh < downAt - cfg.downshiftGapKmh) {
    shiftTo(state, state.gear - 1, cfg);
  }
}

function shiftTo(state: GearboxState, gear: GearIndex, cfg: Tuning['gearbox']): void {
  state.gear = gear;
  state.shiftTimer = cfg.shiftTime;
}

/** Drive force multiplier for the current gear (reverse uses first gear's ratio). */
export function gearRatio(gear: GearIndex, cfg: Tuning['gearbox']): number {
  const index = gear === 0 ? 0 : gear - 1;
  return cfg.ratios[index] ?? 1;
}

/** Approximate engine RPM for the HUD, from speed within the current gear's band. */
export function engineRpm(
  gear: GearIndex,
  absKmh: number,
  throttle: number,
  cfg: Tuning['gearbox'],
  reverseMaxKmh: number,
  maxKmh: number,
): number {
  let low = 0;
  let high: number;
  if (gear === 0) {
    high = reverseMaxKmh;
  } else {
    low = gear === 1 ? 0 : (cfg.upshiftKmh[gear - 2] ?? 0) - cfg.downshiftGapKmh;
    high = cfg.upshiftKmh[gear - 1] ?? maxKmh;
  }
  const t = clamp01((absKmh - low) / Math.max(1, high - low));
  const loaded = Math.max(t, throttle * 0.25);
  return cfg.idleRpm + (cfg.maxRpm - cfg.idleRpm) * loaded;
}

export function gearLabel(gear: GearIndex): string {
  return gear === 0 ? 'R' : String(gear);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

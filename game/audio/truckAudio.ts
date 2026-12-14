import type { Tuning } from '../config/tuning';
import type { TruckTelemetry } from '../vehicles/truckPhysics';
import type { AudioBus } from './audioBus';
import { playAirHiss, playBeep, playImpact, playShift } from './effects';
import { createEngineSound } from './engineSound';
import { createHorn } from './horn';
import { createRoadSound } from './roadSound';

/**
 * Maps truck telemetry to sound: continuous layers (engine, road, skid, horn) every
 * frame, plus edge-triggered effects (gear shifts, air-brake hiss, reverse beeper, impacts).
 */
export interface TruckAudio {
  update(t: Readonly<TruckTelemetry>, horn: boolean, dt: number, tuning: Tuning): void;
  impact(force: number, cfg: Tuning['audio']): void;
  /** Fifth-wheel jaws locking or releasing: a heavy clunk, then an air hiss. */
  coupling(coupled: boolean): void;
  dispose(): void;
}

const BEEP_PERIOD = 0.9; // s
const IMPACT_COOLDOWN = 0.2; // s
/** Sustained contact (e.g. pushing a wall) fires force events every step; only a jump this big re-triggers. */
const IMPACT_ONSET_RATIO = 2.5;
const IMPACT_LEVEL_DECAY = 0.3; // s

export function createTruckAudio(bus: AudioBus): TruckAudio {
  const { ctx } = bus;
  const engine = createEngineSound(ctx, bus.engine);
  const road = createRoadSound(ctx, bus.road, bus.skid);
  const hornVoice = createHorn(ctx, bus.horn);

  let lastGear: number | null = null;
  let lastHandbrake = false;
  let stopHissArmed = false;
  let beepTimer = 0;
  let nextImpactAt = 0;
  let impactLevel = 0;
  let impactLevelAt = 0;

  const live = () => ctx.state === 'running';

  return {
    update(t, horn, dt, tuning) {
      const { audio: cfg, gearbox } = tuning;
      const absKmh = Math.abs(t.forwardKmh);
      const rpmT = clamp01((t.rpm - gearbox.idleRpm) / (gearbox.maxRpm - gearbox.idleRpm));

      // --- Continuous layers ---
      engine.update(t.rpm, rpmT, t.throttle, cfg.cylinders);

      let skid = 0;
      if (t.grounded) {
        skid = clamp01(
          (t.lateralSpeed - cfg.skidStartSpeed) / (cfg.skidFullSpeed - cfg.skidStartSpeed),
        );
        if (t.handbrake && absKmh > 8) skid = Math.max(skid, 0.35 * Math.min(1, absKmh / 40));
      }
      road.update(absKmh, skid, t.grounded);
      hornVoice.set(horn);

      // --- Edge-triggered effects (state is tracked even while silent) ---
      if (lastGear !== null && t.gear !== lastGear) {
        const toOrFromReverse = t.gear === 0 || lastGear === 0;
        if (live() && (absKmh > 3 || toOrFromReverse)) {
          playShift(ctx, bus.effects, toOrFromReverse ? 0.6 : 1);
        }
      }
      lastGear = t.gear;

      if (absKmh > 6 && t.brake > 0.3) stopHissArmed = true;
      if (stopHissArmed && absKmh < 1) {
        stopHissArmed = false;
        if (live()) playAirHiss(ctx, bus.effects, 0.9, 0.9);
      }

      if (t.handbrake !== lastHandbrake) {
        lastHandbrake = t.handbrake;
        if (live())
          playAirHiss(ctx, bus.effects, t.handbrake ? 0.55 : 0.35, t.handbrake ? 0.45 : 0.3);
      }

      if (t.gear === 0 && cfg.reverseBeeperVolume > 0) {
        beepTimer -= dt;
        if (beepTimer <= 0) {
          beepTimer += BEEP_PERIOD;
          if (live()) playBeep(ctx, bus.beeper);
        }
      } else {
        beepTimer = 0;
      }
    },

    impact(force, cfg) {
      const now = ctx.currentTime;
      // Envelope follower over recent contact force: only sharp onsets make a sound.
      const recent = impactLevel * Math.exp(-(now - impactLevelAt) / IMPACT_LEVEL_DECAY);
      impactLevel = Math.max(force, recent);
      impactLevelAt = now;

      if (!live() || now < nextImpactAt) return;
      if (force < cfg.impactMinForce || force < recent * IMPACT_ONSET_RATIO) return;
      nextImpactAt = now + IMPACT_COOLDOWN;
      // Log scale: contact forces span several orders of magnitude.
      const intensity =
        Math.log(force / cfg.impactMinForce) / Math.log(cfg.impactMaxForce / cfg.impactMinForce);
      playImpact(ctx, bus.effects, clamp01(intensity));
    },

    coupling(coupled) {
      if (!live()) return;
      playShift(ctx, bus.effects, coupled ? 1 : 0.7);
      playImpact(ctx, bus.effects, coupled ? 0.25 : 0.12);
      // Air lines connect / disconnect a moment after the jaws.
      window.setTimeout(() => {
        if (live()) playAirHiss(ctx, bus.effects, coupled ? 0.7 : 0.5, coupled ? 0.7 : 0.5);
      }, 250);
    },

    dispose() {
      engine.stop();
      road.stop();
      hornVoice.stop();
    },
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

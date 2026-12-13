import type { Tuning } from '../config/tuning';

/**
 * One AudioContext with a small mixer:
 * category gains -> master -> limiter -> speakers.
 * Everything is synthesized; there are no audio files.
 */
export interface AudioBus {
  ctx: AudioContext;
  master: GainNode;
  engine: GainNode;
  road: GainNode;
  skid: GainNode;
  effects: GainNode;
  horn: GainNode;
  beeper: GainNode;
}

export function createAudioBus(): AudioBus | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null;

  const ctx = new AudioContext({ latencyHint: 'interactive' });

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  limiter.connect(ctx.destination);

  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(limiter);

  const category = () => {
    const g = ctx.createGain();
    g.connect(master);
    return g;
  };

  return {
    ctx,
    master,
    engine: category(),
    road: category(),
    skid: category(),
    effects: category(),
    horn: category(),
    beeper: category(),
  };
}

/** Push volumes from tuning (cheap: only touches params whose value changed). */
export function applyVolumes(bus: AudioBus, cfg: Tuning['audio'], muted: boolean): void {
  setIfChanged(bus.engine.gain, cfg.engineVolume);
  setIfChanged(bus.road.gain, cfg.roadVolume);
  setIfChanged(bus.skid.gain, cfg.skidVolume);
  setIfChanged(bus.effects.gain, cfg.effectsVolume);
  setIfChanged(bus.horn.gain, cfg.hornVolume);
  setIfChanged(bus.beeper.gain, cfg.reverseBeeperVolume);

  // Master fades rather than jumps, so muting/unmuting doesn't click.
  const target = muted ? 0 : cfg.masterVolume;
  const lastTarget = masterTargets.get(bus);
  if (lastTarget !== target) {
    masterTargets.set(bus, target);
    bus.master.gain.setTargetAtTime(target, bus.ctx.currentTime, 0.05);
  }
}

const masterTargets = new WeakMap<AudioBus, number>();

function setIfChanged(param: AudioParam, value: number): void {
  if (Math.abs(param.value - value) > 1e-4) param.value = value;
}

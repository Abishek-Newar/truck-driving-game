import { noiseSource } from './noise';

/** Tyre roll + wind (into `roadOut`) and tyre skid/squeal (into `skidOut`). */
export interface RoadSound {
  /** skid: 0..1 intensity. */
  update(speedKmh: number, skid: number, grounded: boolean): void;
  stop(): void;
}

export function createRoadSound(
  ctx: AudioContext,
  roadOut: AudioNode,
  skidOut: AudioNode,
): RoadSound {
  const roll = noiseSource(ctx, 'brown');
  const rollFilter = filter(ctx, 'lowpass', 200, 0.7);
  const rollGain = gain(ctx);

  const wind = noiseSource(ctx, 'white');
  const windFilter = filter(ctx, 'bandpass', 700, 0.5);
  const windGain = gain(ctx);

  // Two resonant bands on white noise give a tonal, rubbery squeal.
  const skid = noiseSource(ctx, 'white');
  const squealLow = filter(ctx, 'bandpass', 820, 6);
  const squealHigh = filter(ctx, 'bandpass', 1650, 3);
  const skidGain = gain(ctx);

  roll.connect(rollFilter).connect(rollGain).connect(roadOut);
  wind.connect(windFilter).connect(windGain).connect(roadOut);
  skid.connect(squealLow).connect(skidGain);
  skid.connect(squealHigh).connect(skidGain);
  skidGain.connect(skidOut);

  return {
    update(speedKmh, skidAmount, grounded) {
      const t = ctx.currentTime;
      const speedT = Math.min(1, speedKmh / 100);
      rollFilter.frequency.setTargetAtTime(140 + speedKmh * 5, t, 0.1);
      rollGain.gain.setTargetAtTime(grounded ? 0.6 * Math.sqrt(speedT) : 0, t, 0.08);
      windGain.gain.setTargetAtTime(0.35 * speedT * speedT, t, 0.2);
      squealLow.frequency.setTargetAtTime(760 + 120 * speedT, t, 0.1);
      skidGain.gain.setTargetAtTime(skidAmount * 0.9, t, skidAmount > 0 ? 0.04 : 0.12);
    },
    stop() {
      for (const node of [roll, wind, skid]) node.stop();
      rollGain.disconnect();
      windGain.disconnect();
      skidGain.disconnect();
    },
  };
}

function gain(ctx: BaseAudioContext): GainNode {
  const g = ctx.createGain();
  g.gain.value = 0;
  return g;
}

function filter(
  ctx: BaseAudioContext,
  type: BiquadFilterType,
  frequency: number,
  q: number,
): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  return f;
}

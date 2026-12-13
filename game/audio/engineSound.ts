import { noiseSource } from './noise';

/**
 * Synthesized diesel engine.
 * - A harmonically rich oscillator at the firing frequency (rpm/60 * cylinders/2)
 *   plus a quiet sub-octave, soft-clipped, high-passed above speaker rumble and
 *   low-passed (opens up with rpm and load)
 * - Filtered brown noise for intake/exhaust roar under load
 * - A slow amplitude wobble for a lumpy idle
 * - A faint turbo whistle at high rpm + load
 */
export interface EngineSound {
  /** rpmT: 0 at idle .. 1 at max rpm; load: 0..1 throttle actually applied. */
  update(rpm: number, rpmT: number, load: number, cylinders: number): void;
  stop(): void;
}

const SMOOTH = 0.06; // seconds, time constant for parameter glides

export function createEngineSound(ctx: AudioContext, out: AudioNode): EngineSound {
  const main = ctx.createOscillator();
  main.setPeriodicWave(dieselWave(ctx));
  const sub = ctx.createOscillator();
  sub.type = 'triangle';

  const mainGain = gain(ctx, 0.55);
  const subGain = gain(ctx, 0.12);

  const shaper = ctx.createWaveShaper();
  shaper.curve = softClip(2.2);
  shaper.oversample = '2x';

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.Q.value = 0.9;

  // Laptop/phone speakers can't reproduce the ~35 Hz idle fundamental, so strip the
  // deep sub energy (it only eats limiter headroom) and let the harmonics carry the note.
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 55;
  highpass.Q.value = 0.7;

  const body = gain(ctx, 0.4);

  // Lumpy idle: an LFO added onto the body gain.
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  const lfoDepth = gain(ctx, 0.1);

  const roar = noiseSource(ctx, 'brown');
  const roarFilter = ctx.createBiquadFilter();
  roarFilter.type = 'bandpass';
  roarFilter.Q.value = 0.7;
  const roarGain = gain(ctx, 0);

  const turbo = ctx.createOscillator();
  turbo.type = 'sine';
  const turboGain = gain(ctx, 0);

  main.connect(mainGain).connect(shaper);
  sub.connect(subGain).connect(shaper);
  shaper.connect(highpass).connect(lowpass).connect(body).connect(out);
  lfo.connect(lfoDepth).connect(body.gain);
  roar.connect(roarFilter).connect(roarGain).connect(body);
  turbo.connect(turboGain).connect(out);

  main.start();
  sub.start();
  lfo.start();
  turbo.start();

  return {
    update(rpm, rpmT, load, cylinders) {
      const t = ctx.currentTime;
      const firing = (rpm / 60) * (cylinders / 2);
      main.frequency.setTargetAtTime(firing, t, SMOOTH);
      sub.frequency.setTargetAtTime(firing / 2, t, SMOOTH);
      lfo.frequency.setTargetAtTime(rpm / 120, t, SMOOTH);
      lfoDepth.gain.setTargetAtTime(0.12 * (1 - rpmT), t, SMOOTH);

      lowpass.frequency.setTargetAtTime(480 + 1000 * rpmT + 1300 * load, t, SMOOTH);
      body.gain.setTargetAtTime(0.38 + 0.32 * load + 0.2 * rpmT, t, SMOOTH);

      roarFilter.frequency.setTargetAtTime(180 + 500 * rpmT, t, SMOOTH);
      roarGain.gain.setTargetAtTime(0.06 + 0.3 * load * (0.4 + rpmT), t, SMOOTH);

      turbo.frequency.setTargetAtTime(1800 + 2600 * rpmT, t, 0.25);
      turboGain.gain.setTargetAtTime(0.012 * load * rpmT * rpmT, t, 0.2);
    },
    stop() {
      for (const node of [main, sub, lfo, turbo, roar]) node.stop();
      body.disconnect();
      turboGain.disconnect();
    },
  };
}

function gain(ctx: BaseAudioContext, value: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/** Pulse-like spectrum: strong low harmonics, odd ones slightly favoured. */
function dieselWave(ctx: BaseAudioContext): PeriodicWave {
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    imag[i] = (1 / Math.pow(i, 0.85)) * (i % 2 === 0 ? 0.75 : 1);
  }
  return ctx.createPeriodicWave(real, imag);
}

function softClip(amount: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(samples);
  const norm = Math.tanh(amount);
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / norm;
  }
  return curve;
}

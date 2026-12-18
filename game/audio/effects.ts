import { noiseSource } from './noise';

/**
 * Fire-and-forget sound effects. Each call builds a few short-lived nodes that
 * stop themselves; the browser garbage-collects them once they end.
 */

/** Gearbox clunk: a low thump plus a small mechanical click. */
export function playShift(ctx: AudioContext, out: AudioNode, intensity = 1): void {
  const t = ctx.currentTime;
  thump(ctx, out, t, 110, 50, 0.45 * intensity, 0.14);

  const click = noiseSource(ctx, 'white', false);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1500;
  const g = envelope(ctx, t, 0.12 * intensity, 0.002, 0.05);
  click.connect(hp).connect(g).connect(out);
  click.start(t);
  click.stop(t + 0.08);
}

/** Air-brake "pssht": bright filtered noise with a sharp onset and a decay tail. */
export function playAirHiss(
  ctx: AudioContext,
  out: AudioNode,
  intensity: number,
  duration: number,
): void {
  const t = ctx.currentTime;
  const src = noiseSource(ctx, 'white', false);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2200;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(5200, t);
  bp.frequency.exponentialRampToValueAtTime(3200, t + duration);
  bp.Q.value = 0.6;
  const g = envelope(ctx, t, 0.4 * intensity, 0.015, duration);
  src.connect(hp).connect(bp).connect(g).connect(out);
  src.start(t);
  src.stop(t + duration + 0.1);
}

/** Collision: body thump + crunchy noise, with a metallic clank on harder hits. */
export function playImpact(ctx: AudioContext, out: AudioNode, intensity: number): void {
  const t = ctx.currentTime;
  const i = Math.max(0, Math.min(1, intensity));

  thump(ctx, out, t, 85, 30, 0.9 * (0.3 + 0.7 * i), 0.18 + 0.25 * i);

  const crunch = noiseSource(ctx, 'brown', false);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 300 + 2600 * i;
  const g = envelope(ctx, t, 0.8 * (0.25 + 0.75 * i), 0.004, 0.12 + 0.35 * i);
  crunch.connect(lp).connect(g).connect(out);
  crunch.start(t, Math.random());
  crunch.stop(t + 0.6);

  if (i > 0.35) {
    for (const f of [182, 263, 341]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f * (0.97 + Math.random() * 0.06);
      const og = envelope(ctx, t, 0.12 * i, 0.003, 0.5);
      osc.connect(og).connect(out);
      osc.start(t);
      osc.stop(t + 0.6);
    }
  }
}

/** Notes (Hz) for the mission chimes. */
export const CHIMES = {
  accepted: [660, 880],
  delivered: [523, 659, 784, 1047],
  abandoned: [494, 370],
  purchase: [784, 988],
  levelUp: [523, 659, 784, 1047, 1319],
} as const;

/** Soft bell-like arpeggio (HUD feedback for jobs). */
export function playChime(ctx: AudioContext, out: AudioNode, notes: readonly number[]): void {
  const start = ctx.currentTime;
  notes.forEach((f, i) => {
    const t = start + i * 0.11;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    g.connect(out);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    osc.connect(g);
    osc.start(t);
    osc.stop(t + 0.65);
  });
}

/** Reverse-alarm beep. */
export function playBeep(ctx: AudioContext, out: AudioNode): void {
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5, t + 0.006);
  g.gain.setValueAtTime(0.5, t + 0.38);
  g.gain.linearRampToValueAtTime(0.0001, t + 0.41);
  g.connect(out);
  for (const [f, level] of [
    [1150, 1],
    [2300, 0.18],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.frequency.value = f;
    const og = ctx.createGain();
    og.gain.value = level;
    osc.connect(og).connect(g);
    osc.start(t);
    osc.stop(t + 0.45);
  }
}

function thump(
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  fromHz: number,
  toHz: number,
  peak: number,
  decay: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fromHz, t);
  osc.frequency.exponentialRampToValueAtTime(toHz, t + decay);
  const g = envelope(ctx, t, peak, 0.004, decay);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + decay + 0.05);
}

/** Gain node with a fast attack and exponential decay, starting at `t`. */
function envelope(
  ctx: AudioContext,
  t: number,
  peak: number,
  attack: number,
  decay: number,
): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

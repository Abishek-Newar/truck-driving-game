/** Air horn: a three-note sawtooth chord with a small pitch "blip" on press. */
export interface Horn {
  set(pressed: boolean): void;
  stop(): void;
}

const CHORD = [185, 233, 277]; // Hz, roughly F#3 / A#3 / C#4

export function createHorn(ctx: AudioContext, out: AudioNode): Horn {
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 1900;
  lowpass.Q.value = 1.2;

  const env = ctx.createGain();
  env.gain.value = 0;
  lowpass.connect(env).connect(out);

  const oscs = CHORD.map((f) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.3;
    osc.connect(g).connect(lowpass);
    osc.start();
    return osc;
  });

  let pressed = false;

  return {
    set(next) {
      if (next === pressed) return;
      pressed = next;
      const t = ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(env.gain.value, t);
      if (next) {
        env.gain.linearRampToValueAtTime(1, t + 0.04);
        oscs.forEach((osc, i) => {
          const f = CHORD[i] ?? 200;
          osc.frequency.setValueAtTime(f * 0.93, t);
          osc.frequency.exponentialRampToValueAtTime(f, t + 0.09);
        });
      } else {
        env.gain.setTargetAtTime(0, t, 0.04);
      }
    },
    stop() {
      oscs.forEach((o) => o.stop());
      env.disconnect();
    },
  };
}

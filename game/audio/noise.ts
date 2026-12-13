export type NoiseKind = 'white' | 'brown';

const cache = new WeakMap<BaseAudioContext, Partial<Record<NoiseKind, AudioBuffer>>>();
const SECONDS = 2;

/** A cached 2 s noise buffer, generated once per context. */
export function noiseBuffer(ctx: BaseAudioContext, kind: NoiseKind): AudioBuffer {
  let entry = cache.get(ctx);
  if (!entry) {
    entry = {};
    cache.set(ctx, entry);
  }
  const cached = entry[kind];
  if (cached) return cached;

  const length = Math.floor(ctx.sampleRate * SECONDS);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === 'white') {
      data[i] = white;
    } else {
      brown = (brown + 0.02 * white) / 1.02;
      data[i] = brown * 3.5;
    }
  }
  entry[kind] = buffer;
  return buffer;
}

/** A started noise source. Looping sources run until stopped. */
export function noiseSource(
  ctx: BaseAudioContext,
  kind: NoiseKind,
  loop = true,
): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, kind);
  src.loop = loop;
  if (loop) {
    // Random start offset so several loops of the same buffer don't phase-align.
    src.start(0, Math.random() * SECONDS);
  }
  return src;
}

/** Centripetal Catmull-Rom sampling for road centrelines (pure, no three.js). */

export type P3 = [number, number, number];

export interface CurveSample {
  x: number;
  y: number;
  z: number;
  /** Unit tangent in the XZ plane. */
  tx: number;
  tz: number;
  /** Distance along the curve from its start (m). */
  s: number;
}

function knot(t: number, a: P3, b: P3): number {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return t + Math.sqrt(Math.max(d, 1e-6)); // alpha = 0.5 (centripetal)
}

function point(p0: P3, p1: P3, p2: P3, p3: P3, u: number): P3 {
  const t0 = 0;
  const t1 = knot(t0, p0, p1);
  const t2 = knot(t1, p1, p2);
  const t3 = knot(t2, p2, p3);
  const t = t1 + (t2 - t1) * u;
  const out: P3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const a1 = ((t1 - t) / (t1 - t0)) * p0[k]! + ((t - t0) / (t1 - t0)) * p1[k]!;
    const a2 = ((t2 - t) / (t2 - t1)) * p1[k]! + ((t - t1) / (t2 - t1)) * p2[k]!;
    const a3 = ((t3 - t) / (t3 - t2)) * p2[k]! + ((t - t2) / (t3 - t2)) * p3[k]!;
    const b1 = ((t2 - t) / (t2 - t0)) * a1 + ((t - t0) / (t2 - t0)) * a2;
    const b2 = ((t3 - t) / (t3 - t1)) * a2 + ((t - t1) / (t3 - t1)) * a3;
    out[k] = ((t2 - t) / (t2 - t1)) * b1 + ((t - t1) / (t2 - t1)) * b2;
  }
  return out;
}

/**
 * Samples a smooth curve through `points` roughly every `step` metres. The curve passes
 * exactly through every control point, so roads sharing a node meet there. If `pointIndex`
 * is given it receives the sample index of each control point (a closed curve also ends
 * back on its first point, at the last sample).
 */
export function sampleCurve(
  points: P3[],
  closed: boolean,
  step: number,
  pointIndex?: number[],
): CurveSample[] {
  const n = points.length;
  const at = (i: number): P3 => {
    if (closed) return points[((i % n) + n) % n]!;
    if (i < 0) {
      // Mirror the first segment so the curve starts heading at the second point.
      const [a, b] = [points[0]!, points[1]!];
      return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
    }
    if (i >= n) {
      const [a, b] = [points[n - 1]!, points[n - 2]!];
      return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
    }
    return points[i]!;
  };

  const raw: P3[] = [];
  const segments = closed ? n : n - 1;
  for (let i = 0; i < segments; i++) {
    const p1 = at(i);
    const p2 = at(i + 1);
    const steps = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) / step));
    pointIndex?.push(raw.length);
    for (let k = 0; k < steps; k++) raw.push(point(at(i - 1), p1, p2, at(i + 2), k / steps));
  }
  if (!closed) pointIndex?.push(raw.length);
  raw.push(closed ? at(0) : at(n - 1));

  const samples: CurveSample[] = [];
  let s = 0;
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i]!;
    if (i > 0) {
      const q = raw[i - 1]!;
      s += Math.hypot(p[0] - q[0], p[2] - q[2]);
    }
    const prev = raw[Math.max(0, i - 1)]!;
    const next = raw[Math.min(raw.length - 1, i + 1)]!;
    let tx = next[0] - prev[0];
    let tz = next[2] - prev[2];
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    samples.push({ x: p[0], y: p[1], z: p[2], tx, tz, s });
  }
  return samples;
}

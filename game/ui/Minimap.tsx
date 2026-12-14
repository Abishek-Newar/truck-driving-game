'use client';

import { useEffect, useRef } from 'react';
import { playerTelemetry, trailerTelemetry } from '../vehicles/playerTelemetry';
import { drawPlayerArrow, drawTrailerMarker } from './minimap/markers';
import { headingOnMap, PX_PER_M, toMapX, toMapY } from './minimap/projection';
import { getMapImage } from './minimap/renderStatic';

const SIZE = 190; // CSS px
/** Metres across the minimap when stopped / at 90 km/h. */
const SPAN_SLOW = 260;
const SPAN_FAST = 560;
/** Trailer marker size (m), a little oversized so it reads at minimap scale. */
const TRAILER_W = 4;
const TRAILER_L = 15;

/**
 * Heading-up minimap. Drawn every animation frame straight from the telemetry objects,
 * never through React state.
 */
export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = SIZE * dpr;
    canvas.width = canvas.height = px;
    const image = getMapImage();
    const c = px / 2;
    let span = SPAN_SLOW;
    let last = performance.now();
    let raf = 0;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const p = playerTelemetry;
      const t = trailerTelemetry;
      const speedT = Math.min(1, Math.abs(p.forwardKmh) / 90);
      const targetSpan = SPAN_SLOW + (SPAN_FAST - SPAN_SLOW) * speedT;
      span += (targetSpan - span) * (1 - Math.exp(-2 * dt));
      const scale = px / (span * PX_PER_M);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, px, px);
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, c - 2 * dpr, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#3f6f8f';
      ctx.fillRect(0, 0, px, px);
      ctx.translate(c, c);
      ctx.rotate(-headingOnMap(p.heading));
      ctx.scale(scale, scale);
      ctx.translate(-toMapX(p.x), -toMapY(p.z));
      ctx.drawImage(image, 0, 0);

      ctx.save();
      ctx.translate(toMapX(t.x), toMapY(t.z));
      ctx.rotate(headingOnMap(t.heading));
      drawTrailerMarker(ctx, TRAILER_W * PX_PER_M, TRAILER_L * PX_PER_M, 1 / scale);
      ctx.restore();
      ctx.restore();

      ctx.save();
      ctx.translate(c, c);
      drawPlayerArrow(ctx, 9 * dpr);
      ctx.restore();

      // North marker on the rim.
      const r = c - 12 * dpr;
      const north = p.heading;
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${12 * dpr}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', c + Math.sin(north) * r, c - Math.cos(north) * r);

      ctx.beginPath();
      ctx.arc(c, c, c - 2 * dpr, 0, Math.PI * 2);
      ctx.lineWidth = 3 * dpr;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.stroke();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} style={{ width: SIZE, height: SIZE }} className="rounded-full" />;
}

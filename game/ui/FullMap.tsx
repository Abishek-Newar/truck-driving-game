'use client';

import { useEffect, useRef } from 'react';
import { onAction } from '../input/actions';
import { useUiStore } from '../store/uiStore';
import { missions } from '../missions/missionRuntime';
import { playerTelemetry, trailerTelemetry } from '../vehicles/playerTelemetry';
import {
  drawPlayerArrow,
  drawRoute,
  drawTargetPin,
  drawTrailerMarker,
  TARGET_COLORS,
} from './minimap/markers';
import { headingOnMap, MAP_IMAGE_SIZE, PX_PER_M, toMapX, toMapY } from './minimap/projection';
import { getMapImage, SITE_COLORS, siteLabels } from './minimap/renderStatic';

const VIEW = 680; // CSS px (largest side)

/** Full north-up map with site names, toggled with N / D-pad up. */
export function FullMap() {
  const open = useUiStore((s) => s.mapOpen);
  useEffect(() => onAction('toggleMap', () => useUiStore.getState().toggleMap()), []);
  if (!open) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40">
      <div className="rounded-xl bg-black/60 p-3 backdrop-blur-sm">
        <MapCanvas />
        <div className="mt-2 flex items-center justify-between text-xs text-white/70">
          <Legend />
          <span>N / D-pad ↑ to close</span>
        </div>
      </div>
    </div>
  );
}

function Legend() {
  const items: [string, string][] = [
    ['Depot', SITE_COLORS.depot],
    ['Industry', SITE_COLORS.industry],
    ['Town', SITE_COLORS.town],
    ['Service', SITE_COLORS.service],
    ['Testing', SITE_COLORS.testing],
  ];
  return (
    <div className="flex gap-3">
      {items.map(([label, color]) => (
        <span key={label} className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

function MapCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.round(Math.min(VIEW, window.innerHeight * 0.8) * dpr);
    canvas.width = canvas.height = px;
    canvas.style.width = canvas.style.height = `${px / dpr}px`;
    const image = getMapImage();
    const labels = siteLabels();
    const scale = px / MAP_IMAGE_SIZE;
    let raf = 0;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(image, 0, 0, px, px);
      ctx.scale(scale, scale);

      ctx.font = `600 ${(11 * dpr) / scale}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (const l of labels) {
        ctx.lineWidth = (3 * dpr) / scale;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.strokeText(l.name, l.x, l.y - 4 / scale);
        ctx.fillStyle = SITE_COLORS[l.kind];
        ctx.fillText(l.name, l.x, l.y - 4 / scale);
      }

      if (missions.route) drawRoute(ctx, missions.route.points, toMapX, toMapY, (3 * dpr) / scale);
      const target = missions.target;
      if (target) {
        ctx.save();
        ctx.translate(toMapX(target.x), toMapY(target.z));
        drawTargetPin(ctx, (6 * dpr) / scale, TARGET_COLORS[target.kind]);
        ctx.restore();
      }

      const t = trailerTelemetry;
      ctx.save();
      ctx.translate(toMapX(t.x), toMapY(t.z));
      ctx.rotate(headingOnMap(t.heading));
      drawTrailerMarker(ctx, 2.5 * PX_PER_M * 2.5, 13.6 * PX_PER_M * 1.5, 1 / scale);
      ctx.restore();

      const p = playerTelemetry;
      ctx.save();
      ctx.translate(toMapX(p.x), toMapY(p.z));
      ctx.rotate(headingOnMap(p.heading));
      drawPlayerArrow(ctx, (10 * dpr) / scale);
      ctx.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="rounded-lg" />;
}

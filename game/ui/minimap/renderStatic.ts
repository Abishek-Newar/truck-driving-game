import { getWorldMap } from '../../world/map';
import { MAP_HALF_SIZE, SEA_LEVEL, type SiteKind } from '../../world/map/mapData';
import { CELL_SIZE, CELLS, VERTS } from '../../world/map/terrain';
import { MAP_IMAGE_SIZE, PX_PER_M, toMapX, toMapY } from './projection';

/** Map image drawn once: shaded terrain, sea, site pads and roads (labels are drawn live). */

export const SITE_COLORS: Record<SiteKind, string> = {
  depot: '#f2c230',
  industry: '#e07a30',
  town: '#d9d2c3',
  service: '#55b0e0',
  testing: '#b07fe0',
};

const ROAD_STYLE = {
  highway: { width: 7, color: '#f4efe2', casing: '#3b3b3b' },
  road: { width: 4.5, color: '#e9e3d4', casing: '#4a4a4a' },
  dirt: { width: 3, color: '#c9b48a', casing: '#6b5b3e' },
} as const;

let cached: HTMLCanvasElement | null = null;

export function getMapImage(): HTMLCanvasElement {
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MAP_IMAGE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  drawTerrain(ctx);
  drawSites(ctx);
  drawRoads(ctx);
  cached = canvas;
  return canvas;
}

function drawTerrain(ctx: CanvasRenderingContext2D): void {
  // One pixel per terrain cell, shaded from the north-west, then scaled up smoothly.
  const { heights } = getWorldMap().terrain;
  const src = document.createElement('canvas');
  src.width = src.height = CELLS;
  const sctx = src.getContext('2d');
  if (!sctx) return;
  const img = sctx.createImageData(CELLS, CELLS);
  for (let py = 0; py < CELLS; py++) {
    for (let px = 0; px < CELLS; px++) {
      // Image x grows toward -X (west on the left), image y grows toward -Z (north up).
      const i = CELLS - px;
      const j = CELLS - py;
      const h = heights[j * VERTS + i]!;
      const hx = heights[j * VERTS + Math.max(0, i - 1)]! - h;
      const hz = heights[Math.min(CELLS, j + 1) * VERTS + i]! - h;
      const shade = Math.max(0.55, Math.min(1.25, 1 + (hx - hz) / CELL_SIZE));
      let r: number;
      let g: number;
      let b: number;
      if (h < SEA_LEVEL) {
        const deep = Math.min(1, (SEA_LEVEL - h) / 6);
        [r, g, b] = [70 - 25 * deep, 135 - 30 * deep, 175 - 20 * deep];
      } else if (h < SEA_LEVEL + 2) {
        [r, g, b] = [205 * shade, 190 * shade, 140 * shade];
      } else {
        const high = Math.min(1, Math.max(0, (h - 25) / 60));
        [r, g, b] = [
          (112 + 40 * high) * shade,
          (140 - 10 * high) * shade,
          (92 + 20 * high) * shade,
        ];
      }
      const k = (py * CELLS + px) * 4;
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = b;
      img.data[k + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(src, 0, 0, MAP_IMAGE_SIZE, MAP_IMAGE_SIZE);
}

function drawSites(ctx: CanvasRenderingContext2D): void {
  for (const site of getWorldMap().network.sites) {
    const [w, d] = site.size;
    ctx.save();
    ctx.translate(toMapX(site.center[0]), toMapY(site.center[1]));
    ctx.rotate(-site.yaw); // the X mirror flips rotation direction
    ctx.fillStyle = 'rgba(120, 120, 118, 0.9)';
    ctx.fillRect((-w / 2) * PX_PER_M, (-d / 2) * PX_PER_M, w * PX_PER_M, d * PX_PER_M);
    ctx.strokeStyle = SITE_COLORS[site.kind];
    ctx.lineWidth = 2;
    ctx.strokeRect((-w / 2) * PX_PER_M, (-d / 2) * PX_PER_M, w * PX_PER_M, d * PX_PER_M);
    ctx.restore();
  }
}

function drawRoads(ctx: CanvasRenderingContext2D): void {
  const { roads } = getWorldMap().network;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of ['casing', 'fill'] as const) {
    for (const kind of ['dirt', 'road', 'highway'] as const) {
      const style = ROAD_STYLE[kind];
      ctx.strokeStyle = pass === 'casing' ? style.casing : style.color;
      ctx.lineWidth = pass === 'casing' ? style.width + 2 : style.width;
      for (const road of roads) {
        if (road.def.kind !== kind) continue;
        ctx.beginPath();
        road.samples.forEach((s, k) => {
          if (k % 3 !== 0 && k !== road.samples.length - 1) return;
          const x = toMapX(s.x);
          const y = toMapY(s.z);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    }
  }
}

/** For labels: site centres in image pixels. */
export function siteLabels(): { name: string; kind: SiteKind; x: number; y: number }[] {
  return getWorldMap().network.sites.map((s) => ({
    name: s.name,
    kind: s.kind,
    x: toMapX(s.center[0]),
    y: toMapY(s.center[1]),
  }));
}

export const MAP_SIZE_M = MAP_HALF_SIZE * 2;

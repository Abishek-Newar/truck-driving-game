/** Player arrow and trailer marker, drawn in the current canvas transform. */

export function drawPlayerArrow(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.7, size * 0.75);
  ctx.lineTo(0, size * 0.35);
  ctx.lineTo(-size * 0.7, size * 0.75);
  ctx.closePath();
  ctx.fillStyle = '#ff4d2e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, size / 6);
  ctx.fill();
  ctx.stroke();
}

/** Trailer footprint (`width` × `length` in canvas units), long axis vertical. */
export function drawTrailerMarker(
  ctx: CanvasRenderingContext2D,
  width: number,
  length: number,
  outline: number,
): void {
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#2b2d31';
  ctx.lineWidth = outline;
  ctx.fillRect(-width / 2, -length / 2, width, length);
  ctx.strokeRect(-width / 2, -length / 2, width, length);
}

export const TARGET_COLORS = { trailer: '#ffb703', bay: '#3ddc84' } as const;

/** Guidance route (world x, z pairs), in map-image coordinates under the current transform. */
export function drawRoute(
  ctx: CanvasRenderingContext2D,
  points: Float32Array,
  toX: (x: number) => number,
  toY: (z: number) => number,
  width: number,
): void {
  if (points.length < 4) return;
  ctx.beginPath();
  ctx.moveTo(toX(points[0]!), toY(points[1]!));
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(toX(points[i]!), toY(points[i + 1]!));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.75)';
  ctx.lineWidth = width * 1.8;
  ctx.stroke();
  ctx.strokeStyle = '#ff9f1c';
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Round target pin centred on the origin. */
export function drawTargetPin(ctx: CanvasRenderingContext2D, radius: number, color: string): void {
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = radius * 0.35;
  ctx.fill();
  ctx.stroke();
}

/** Small triangle pointing along +x (rotate the context to aim it). */
export function drawEdgeArrow(ctx: CanvasRenderingContext2D, size: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.6, size * 0.75);
  ctx.lineTo(-size * 0.6, -size * 0.75);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = size * 0.25;
  ctx.fill();
  ctx.stroke();
}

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

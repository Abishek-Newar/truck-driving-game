import { tuning } from '../config/tuning';
import { getGamepadSnapshot } from './gamepad';

/**
 * Free look (mouse drag / right stick) and chase zoom (mouse wheel), as module state.
 * Devices write deltas here; the camera reads the smoothed offsets each frame.
 */
export interface LookState {
  /** Offset from straight ahead (rad): + yaw = toward the truck's left, + pitch = up. */
  yaw: number;
  pitch: number;
  /** Chase distance multiplier. */
  zoom: number;
}

const look: LookState = { yaw: 0, pitch: 0, zoom: 1 };
let pendingX = 0;
let pendingY = 0;
let pendingZoom = 0;
let idle = Number.POSITIVE_INFINITY;
let dragging = false;

export function getLook(): Readonly<LookState> {
  return look;
}

/** Snap back to centre (camera mode changes, resets). Keeps the zoom. */
export function resetLook(): void {
  look.yaw = 0;
  look.pitch = 0;
  pendingX = pendingY = 0;
}

/**
 * Apply this frame's input and ease back to centre once the player stops looking.
 * `maxYaw` / `maxPitch` clamp the offsets for the current camera mode.
 */
export function stepLook(dt: number, maxYaw: number, maxPitch: number): Readonly<LookState> {
  const c = tuning.camera;
  const pad = getGamepadSnapshot();
  const stick = pad.connected && (pad.lookX !== 0 || pad.lookY !== 0);
  let dYaw = -pendingX * c.mouseLookSensitivity;
  let dPitch = -pendingY * c.mouseLookSensitivity;
  if (stick) {
    dYaw -= pad.lookX * c.stickLookSpeed * dt;
    dPitch -= pad.lookY * c.stickLookSpeed * dt;
  }
  pendingX = pendingY = 0;

  if (dYaw !== 0 || dPitch !== 0 || dragging || stick) idle = 0;
  else idle += dt;

  look.yaw = Math.max(-maxYaw, Math.min(maxYaw, look.yaw + dYaw));
  look.pitch = Math.max(-maxPitch, Math.min(maxPitch, look.pitch + dPitch));
  if (idle > c.lookRecenterDelay) {
    const k = 1 - Math.exp(-c.lookRecenterStiffness * dt);
    look.yaw -= look.yaw * k;
    look.pitch -= look.pitch * k;
  }

  if (pendingZoom !== 0) {
    look.zoom = Math.max(c.minZoom, Math.min(c.maxZoom, look.zoom * Math.exp(pendingZoom * 0.001)));
    pendingZoom = 0;
  }
  return look;
}

/** Drag anywhere on the game canvas to look around; scroll to zoom. Returns a detach fn. */
export function attachMouseLook(el: HTMLElement): () => void {
  let lastX = 0;
  let lastY = 0;
  const down = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    pendingX += e.clientX - lastX;
    pendingY += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const up = (e: PointerEvent) => {
    dragging = false;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    pendingZoom += e.deltaY;
  };
  const menu = (e: Event) => e.preventDefault();
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', wheel, { passive: false });
  el.addEventListener('contextmenu', menu);
  return () => {
    dragging = false;
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    el.removeEventListener('wheel', wheel);
    el.removeEventListener('contextmenu', menu);
  };
}

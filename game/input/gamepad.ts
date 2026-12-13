import { gamepadBindings as b } from '../config/controls';
import { emitAction } from './actions';

export interface GamepadSnapshot {
  connected: boolean;
  throttle: number;
  brake: number;
  /** -1 (right) .. 1 (left), matching VehicleInput. */
  steer: number;
  handbrake: boolean;
  horn: boolean;
}

const snapshot: GamepadSnapshot = {
  connected: false,
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  horn: false,
};

let prevReset = false;
let prevCamera = false;
let prevMute = false;

function firstPad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  for (const pad of navigator.getGamepads()) if (pad?.connected) return pad;
  return null;
}

function deadzone(v: number): number {
  const a = Math.abs(v);
  if (a < b.deadzone) return 0;
  return Math.sign(v) * ((a - b.deadzone) / (1 - b.deadzone));
}

/** Read the first connected gamepad. Call once per frame. Emits edge-triggered actions. */
export function pollGamepad(): GamepadSnapshot {
  const pad = firstPad();
  if (!pad) {
    snapshot.connected = false;
    snapshot.throttle = snapshot.brake = snapshot.steer = 0;
    snapshot.handbrake = snapshot.horn = false;
    prevReset = prevCamera = prevMute = false;
    return snapshot;
  }

  const btn = (i: number) => pad.buttons[i];
  snapshot.connected = true;
  snapshot.throttle = btn(b.throttleButton)?.value ?? 0;
  snapshot.brake = btn(b.brakeButton)?.value ?? 0;
  snapshot.steer = -deadzone(pad.axes[b.steerAxis] ?? 0);
  snapshot.handbrake = btn(b.handbrakeButton)?.pressed ?? false;
  snapshot.horn = btn(b.hornButton)?.pressed ?? false;

  const reset = btn(b.resetButton)?.pressed ?? false;
  const camera = btn(b.toggleCameraButton)?.pressed ?? false;
  if (reset && !prevReset) emitAction('resetVehicle');
  const mute = btn(b.toggleMuteButton)?.pressed ?? false;
  if (camera && !prevCamera) emitAction('toggleCamera');
  if (mute && !prevMute) emitAction('toggleMute');
  prevReset = reset;
  prevCamera = camera;
  prevMute = mute;

  return snapshot;
}

export function getGamepadSnapshot(): Readonly<GamepadSnapshot> {
  return snapshot;
}

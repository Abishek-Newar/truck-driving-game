import { gamepadBindings as b } from '../config/controls';
import { emitAction, type GameAction } from './actions';
import { isMenuMode } from './menuMode';

export interface GamepadSnapshot {
  connected: boolean;
  throttle: number;
  brake: number;
  /** -1 (right) .. 1 (left), matching VehicleInput. */
  steer: number;
  handbrake: boolean;
  horn: boolean;
  /** Right stick, -1..1 each (x right, y down). */
  lookX: number;
  lookY: number;
}

const snapshot: GamepadSnapshot = {
  connected: false,
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  horn: false,
  lookX: 0,
  lookY: 0,
};

/** Edge-triggered gamepad buttons → one-shot actions. */
const actionButtons: [GameAction, number][] = [
  ['resetVehicle', b.resetButton],
  ['toggleCamera', b.toggleCameraButton],
  ['toggleMute', b.toggleMuteButton],
  ['toggleCoupling', b.toggleCouplingButton],
  ['toggleReverseAssist', b.toggleReverseAssistButton],
  ['toggleMap', b.toggleMapButton],
  ['toggleJobBoard', b.toggleJobBoardButton],
  ['toggleServices', b.toggleServicesButton],
];
/** In menu mode these replace the driving actions on the same buttons. */
const menuButtons: [GameAction, number][] = [
  ['menuUp', b.menuUpButton],
  ['menuDown', b.menuDownButton],
  ['menuLeft', b.menuLeftButton],
  ['menuRight', b.menuRightButton],
  ['menuConfirm', b.menuConfirmButton],
  ['menuBack', b.menuBackButton],
  ['toggleJobBoard', b.toggleJobBoardButton],
  ['toggleServices', b.toggleServicesButton],
];
const prevPressed = new Map<number, boolean>();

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
    snapshot.lookX = snapshot.lookY = 0;
    snapshot.handbrake = snapshot.horn = false;
    prevPressed.clear();
    return snapshot;
  }

  const btn = (i: number) => pad.buttons[i];
  snapshot.connected = true;
  snapshot.throttle = btn(b.throttleButton)?.value ?? 0;
  snapshot.brake = btn(b.brakeButton)?.value ?? 0;
  snapshot.steer = -deadzone(pad.axes[b.steerAxis] ?? 0);
  snapshot.handbrake = btn(b.handbrakeButton)?.pressed ?? false;
  snapshot.horn = btn(b.hornButton)?.pressed ?? false;
  snapshot.lookX = deadzone(pad.axes[b.lookXAxis] ?? 0);
  snapshot.lookY = deadzone(pad.axes[b.lookYAxis] ?? 0);

  const buttons = isMenuMode() ? menuButtons : actionButtons;
  for (const [action, index] of buttons) {
    const pressed = btn(index)?.pressed ?? false;
    if (pressed && !prevPressed.get(index)) emitAction(action);
  }
  // Track every button's state, so switching modes never fires a held button.
  pad.buttons.forEach((button, index) => prevPressed.set(index, button.pressed));

  return snapshot;
}

export function getGamepadSnapshot(): Readonly<GamepadSnapshot> {
  return snapshot;
}

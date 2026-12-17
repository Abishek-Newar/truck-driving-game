import { keyBindings } from '../config/controls';
import type { VehicleInput } from '../vehicles/truckPhysics';
import { getGamepadSnapshot } from './gamepad';
import { isAnyKeyDown } from './keyboard';
import { isMenuMode } from './menuMode';

/** Merge keyboard + gamepad into one VehicleInput (written into `out`, no allocation). */
export function readVehicleInput(out: VehicleInput): VehicleInput {
  if (isMenuMode()) {
    // A menu has the input: coast to a stop (auto-hold keeps the truck parked).
    out.throttle = out.brake = out.steer = 0;
    out.handbrake = false;
    return out;
  }
  const pad = getGamepadSnapshot();
  const key = (codes: readonly string[]) => (isAnyKeyDown(codes) ? 1 : 0);

  const keySteer = key(keyBindings.steerLeft) - key(keyBindings.steerRight);

  out.throttle = Math.max(key(keyBindings.throttle), pad.throttle);
  out.brake = Math.max(key(keyBindings.brake), pad.brake);
  out.steer = Math.max(-1, Math.min(1, keySteer + pad.steer));
  out.handbrake = isAnyKeyDown(keyBindings.handbrake) || pad.handbrake;
  return out;
}

/** Horn is held, from keyboard or gamepad. */
export function isHornPressed(): boolean {
  return isAnyKeyDown(keyBindings.horn) || getGamepadSnapshot().horn;
}

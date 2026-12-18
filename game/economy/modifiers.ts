import type { Tuning } from '../config/tuning';
import { upgradeValue, type UpgradeLevels } from './upgrades';

export interface VehicleModifiers {
  /** Engine force multiplier. */
  power: number;
  /** Service brake multiplier. */
  brake: number;
  /** Multiplies cargo damage from hits and rollovers. */
  cargoDamage: number;
  /** Forward speed cap (km/h): limp mode on an empty tank, else Infinity. */
  maxKmh: number;
}

/** What upgrades, wear and the fuel level do to the truck. */
export function vehicleModifiers(
  levels: UpgradeLevels,
  truckDamage: number,
  fuelL: number,
  cfg: Tuning['economy'],
): VehicleModifiers {
  const engine = upgradeValue('engine', levels.engine, 1);
  const wear = 1 - Math.min(1, Math.max(0, truckDamage)) * cfg.damagePowerLoss;
  const empty = fuelL <= 0;
  return {
    power: engine * wear * (empty ? cfg.limpPower : 1),
    brake: upgradeValue('brakes', levels.brakes, 1),
    cargoDamage: upgradeValue('suspension', levels.suspension, 1),
    maxKmh: empty ? cfg.limpMaxKmh : Number.POSITIVE_INFINITY,
  };
}

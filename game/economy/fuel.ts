import type { Tuning } from '../config/tuning';
import { upgradeValue, type UpgradeLevels } from './upgrades';

type EconomyTuning = Tuning['economy'];

/** Litres burned over `dt` seconds: work at the wheels plus idle. */
export function fuelBurn(drivePowerW: number, dt: number, cfg: EconomyTuning): number {
  const workMJ = (drivePowerW * dt) / 1e6;
  return workMJ * cfg.fuelPerMJ + (cfg.idleLitresPerMin / 60) * dt;
}

export function tankSize(levels: UpgradeLevels, cfg: EconomyTuning): number {
  return upgradeValue('tank', levels.tank, cfg.baseTankL);
}

import { create } from 'zustand';
import type { ServiceKind } from '../economy/services';
import type { UpgradeLevels } from '../economy/upgrades';
import type { SiteId } from '../world/map/mapData';

/** HUD-facing career state. Written at a throttled rate by EconomySystem. */
export interface EconomyHudState {
  money: number;
  xp: number;
  level: number;
  /** Progress through the current level, 0..1 (rounded). */
  levelProgress: number;
  fuelL: number;
  tankL: number;
  /** Fuel fraction, rounded to 0.5%. */
  fuelFrac: number;
  lowFuel: boolean;
  /** Empty tank: the engine runs at limp power. */
  limp: boolean;
  /** Truck wear, whole percent. */
  damagePct: number;
  upgrades: UpgradeLevels;
  /** The service site the truck is stopped at, with what it offers; else null. */
  serviceSite: SiteId | null;
  services: readonly ServiceKind[];
}

export const useEconomyStore = create<EconomyHudState>(() => ({
  money: 0,
  xp: 0,
  level: 1,
  levelProgress: 0,
  fuelL: 0,
  tankL: 1,
  fuelFrac: 1,
  lowFuel: false,
  limp: false,
  damagePct: 0,
  upgrades: { engine: 0, brakes: 0, tank: 0, suspension: 0 },
  serviceSite: null,
  services: [],
}));

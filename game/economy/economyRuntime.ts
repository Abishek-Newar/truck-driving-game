import { tuning } from '../config/tuning';
import { emitGameEvent } from '../systems/events';
import { playerModifiers } from '../vehicles/playerModifiers';
import { fuelBurn, tankSize } from './fuel';
import { levelForXp } from './levels';
import { vehicleModifiers, type VehicleModifiers } from './modifiers';
import { deliveryXp, refuelQuote, repairQuote } from './pricing';
import { nextTier, stockUpgrades, type UpgradeId, type UpgradeLevels } from './upgrades';

/**
 * The player's career: money, XP, the truck's fuel, wear and upgrades. Plain TypeScript
 * (no React), driven by EconomySystem.tsx and the mission runtime; saved by game/save.
 */

export interface CareerStats {
  deliveries: number;
  earned: number;
  distanceKm: number;
}

interface EconomyRuntime {
  money: number;
  xp: number;
  level: number;
  stats: CareerStats;
  fuelL: number;
  /** Truck wear, 0..1. */
  damage: number;
  upgrades: UpgradeLevels;
  modifiers: VehicleModifiers;
  /** Bumped on changes the HUD lists (money, xp, upgrades, repairs). */
  version: number;
}

export const economy: EconomyRuntime = {
  money: 0,
  xp: 0,
  level: 1,
  stats: { deliveries: 0, earned: 0, distanceKm: 0 },
  fuelL: 0,
  damage: 0,
  upgrades: stockUpgrades(),
  modifiers: { power: 1, brake: 1, cargoDamage: 1, maxKmh: Number.POSITIVE_INFINITY },
  version: 0,
};

function changed(): void {
  economy.version++;
  refreshModifiers();
}

function refreshModifiers(): void {
  const m = vehicleModifiers(economy.upgrades, economy.damage, economy.fuelL, tuning.economy);
  economy.modifiers = m;
  playerModifiers.power = m.power;
  playerModifiers.brake = m.brake;
  playerModifiers.maxKmh = m.maxKmh;
}

export function currentTankSize(): number {
  return tankSize(economy.upgrades, tuning.economy);
}

/** A new career: starting money, a full stock tank, no wear. */
export function newCareer(): void {
  economy.money = tuning.economy.startMoney;
  economy.xp = 0;
  economy.level = 1;
  economy.stats = { deliveries: 0, earned: 0, distanceKm: 0 };
  economy.upgrades = stockUpgrades();
  economy.damage = 0;
  economy.fuelL = currentTankSize();
  changed();
}

export interface CareerState {
  money: number;
  xp: number;
  stats: CareerStats;
  fuelL: number;
  damage: number;
  upgrades: Partial<Record<string, number>>;
}

/** Loads saved career values (unknown upgrade ids are ignored, tiers clamped). */
export function restoreCareer(s: CareerState): void {
  economy.money = Math.max(0, Math.round(s.money));
  economy.xp = Math.max(0, Math.round(s.xp));
  economy.level = levelForXp(economy.xp);
  economy.stats = { ...s.stats };
  const upgrades = stockUpgrades();
  for (const id of Object.keys(upgrades) as UpgradeId[]) {
    const tier = s.upgrades[id] ?? 0;
    let max = 0;
    while (nextTier(id, max)) max++;
    upgrades[id] = Math.min(Math.max(0, Math.floor(tier)), max);
  }
  economy.upgrades = upgrades;
  economy.damage = Math.min(1, Math.max(0, s.damage));
  economy.fuelL = Math.min(Math.max(0, s.fuelL), currentTankSize());
  changed();
}

/** Pays a delivery: money, stats and XP (raising the level, with an event). */
export function recordDelivery(total: number): void {
  const pay = Math.max(0, Math.round(total));
  economy.money += pay;
  economy.stats = {
    ...economy.stats,
    deliveries: economy.stats.deliveries + 1,
    earned: economy.stats.earned + pay,
  };
  economy.xp += deliveryXp(pay, tuning.economy.xpPerDollar);
  const level = levelForXp(economy.xp);
  const levelUp = level > economy.level;
  economy.level = level;
  changed();
  if (levelUp) emitGameEvent('levelUp', { level });
}

/** Takes `amount` if there is enough money. */
export function spend(amount: number): boolean {
  const cost = Math.round(amount);
  if (cost < 0 || cost > economy.money) return false;
  economy.money -= cost;
  changed();
  return true;
}

/** Fills the tank, or as much as the money covers. Returns litres bought. */
export function refuel(): number {
  const tank = currentTankSize();
  const q = refuelQuote(economy.fuelL, tank, economy.money, tuning.economy.fuelPrice);
  if (q.litres <= 0 || !spend(q.cost)) return 0;
  economy.fuelL = q.full ? tank : Math.min(tank, economy.fuelL + q.litres);
  changed();
  emitGameEvent('serviceUsed', { kind: 'fuel', cost: q.cost });
  return q.litres;
}

/** Repairs the truck, or as much as the money covers. Returns wear removed. */
export function repair(): number {
  const q = repairQuote(economy.damage, economy.money, tuning.economy.repairPerPct);
  if (q.amount <= 0 || !spend(q.cost)) return 0;
  economy.damage = q.full ? 0 : Math.max(0, economy.damage - q.amount);
  changed();
  emitGameEvent('serviceUsed', { kind: 'repair', cost: q.cost });
  return q.amount;
}

export type BuyResult = 'ok' | 'maxed' | 'money';

export function buyUpgrade(id: UpgradeId): BuyResult {
  const next = nextTier(id, economy.upgrades[id]);
  if (!next) return 'maxed';
  if (!spend(next.price)) return 'money';
  economy.upgrades = { ...economy.upgrades, [id]: next.tier };
  changed();
  emitGameEvent('serviceUsed', { kind: 'upgrade', cost: next.price });
  return 'ok';
}

/** A hit on the truck body (N): wear above the threshold. */
export function addTruckImpact(force: number): void {
  const cfg = tuning.economy;
  if (force <= cfg.truckImpactThreshold) return;
  const added = (force - cfg.truckImpactThreshold) * cfg.truckDamagePerNewton;
  economy.damage = Math.min(1, economy.damage + added);
  refreshModifiers();
}

/** Per-frame: fuel burn and distance driven. */
export function tickEconomy(dt: number, drivePowerW: number, kmh: number): void {
  const hadFuel = economy.fuelL > 0;
  economy.fuelL = Math.max(0, economy.fuelL - fuelBurn(drivePowerW, dt, tuning.economy));
  economy.stats.distanceKm += (Math.abs(kmh) / 3600) * dt;
  if (hadFuel !== economy.fuelL > 0) changed();
}

/** Debug helpers (dev panel). */
export function debugSetCareer(
  patch: Partial<Pick<EconomyRuntime, 'money' | 'fuelL' | 'damage' | 'xp'>>,
): void {
  Object.assign(economy, patch);
  economy.level = levelForXp(economy.xp);
  changed();
}

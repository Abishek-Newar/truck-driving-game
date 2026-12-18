/**
 * Service quotes. There is no debt: when money is short, a quote covers what it can.
 * All amounts are whole dollars.
 */

export interface RefuelQuote {
  litres: number;
  cost: number;
  /** True when the quote fills the tank. */
  full: boolean;
}

export function refuelQuote(
  fuelL: number,
  tankL: number,
  money: number,
  price: number,
): RefuelQuote {
  const needed = Math.max(0, tankL - fuelL);
  if (needed < 0.5) return { litres: 0, cost: 0, full: true };
  const fullCost = Math.ceil(needed * price);
  if (price <= 0 || fullCost <= money) return { litres: needed, cost: fullCost, full: true };
  const cost = Math.max(0, Math.floor(money));
  return { litres: cost / price, cost, full: false };
}

export interface RepairQuote {
  /** Wear removed (0..1). */
  amount: number;
  cost: number;
  full: boolean;
}

export function repairQuote(damage: number, money: number, perPct: number): RepairQuote {
  if (damage <= 0.0005) return { amount: 0, cost: 0, full: true };
  const fullCost = Math.ceil(damage * 100 * perPct);
  if (perPct <= 0 || fullCost <= money) return { amount: damage, cost: fullCost, full: true };
  const cost = Math.max(0, Math.floor(money));
  return { amount: cost / perPct / 100, cost, full: false };
}

export function deliveryXp(total: number, xpPerDollar: number): number {
  return Math.max(0, Math.round(total * xpPerDollar));
}

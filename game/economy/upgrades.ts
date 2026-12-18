import { z } from 'zod';

/**
 * The Home Yard garage: upgrade lines, each with tiers bought in order. `value` is what
 * the tier sets: a multiplier, or for the tank its size in litres. Tier 0 is stock.
 */
const tierSchema = z.object({ price: z.number().int().positive(), value: z.number().positive() });

const upgradeSchema = z.object({
  id: z.enum(['engine', 'brakes', 'tank', 'suspension']),
  name: z.string().min(1),
  /** What one tier does, with {value} formatted by the UI. */
  effect: z.string().min(1),
  tiers: z.array(tierSchema).min(1),
});

export type UpgradeDef = z.infer<typeof upgradeSchema>;
export type UpgradeId = UpgradeDef['id'];
export type UpgradeLevels = Record<UpgradeId, number>;

export const upgrades: readonly UpgradeDef[] = z.array(upgradeSchema).parse([
  {
    id: 'engine',
    name: 'Engine tune',
    effect: 'Engine power',
    tiers: [
      { price: 5000, value: 1.1 },
      { price: 10000, value: 1.2 },
      { price: 18000, value: 1.35 },
    ],
  },
  {
    id: 'brakes',
    name: 'Brake package',
    effect: 'Braking force',
    tiers: [
      { price: 4000, value: 1.15 },
      { price: 8000, value: 1.3 },
      { price: 14000, value: 1.5 },
    ],
  },
  {
    id: 'tank',
    name: 'Fuel tank',
    effect: 'Tank size',
    tiers: [
      { price: 3000, value: 650 },
      { price: 6000, value: 800 },
      { price: 10000, value: 1000 },
    ],
  },
  {
    id: 'suspension',
    name: 'Air-ride suspension',
    effect: 'Cargo damage taken',
    tiers: [
      { price: 5000, value: 0.85 },
      { price: 10000, value: 0.7 },
      { price: 16000, value: 0.55 },
    ],
  },
]);

export const upgradeById: ReadonlyMap<UpgradeId, UpgradeDef> = new Map(
  upgrades.map((u) => [u.id, u]),
);

export function stockUpgrades(): UpgradeLevels {
  return { engine: 0, brakes: 0, tank: 0, suspension: 0 };
}

/** The value a line gives at `tier`, or `stock` at tier 0. */
export function upgradeValue(id: UpgradeId, tier: number, stock: number): number {
  if (tier <= 0) return stock;
  const tiers = upgradeById.get(id)?.tiers ?? [];
  return tiers[Math.min(tier, tiers.length) - 1]?.value ?? stock;
}

/** The next tier to buy, or null at the top. */
export function nextTier(
  id: UpgradeId,
  tier: number,
): { tier: number; price: number; value: number } | null {
  const next = upgradeById.get(id)?.tiers[tier];
  return next ? { tier: tier + 1, ...next } : null;
}

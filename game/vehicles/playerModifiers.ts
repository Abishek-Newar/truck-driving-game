/**
 * Live multipliers on the player's truck from the economy (upgrades, wear, an empty tank).
 * Written by the economy system, copied into the rig's step options every physics step,
 * so `tuning` (and the Leva panel) stays the untouched baseline.
 */
export const playerModifiers = {
  /** Engine force multiplier. */
  power: 1,
  /** Service brake multiplier (tractor and trailer). */
  brake: 1,
  /** Forward speed cap (km/h), e.g. limp mode; Infinity = none. */
  maxKmh: Number.POSITIVE_INFINITY,
};

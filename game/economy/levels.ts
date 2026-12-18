/** Total XP needed to reach each driver level (index 0 = level 1). */
export const levelXp: readonly number[] = [
  0, 500, 1200, 2200, 3500, 5200, 7300, 10000, 13500, 18000,
];

export const MAX_LEVEL = levelXp.length;

export function levelForXp(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= levelXp[level]!) level++;
  return level;
}

/** Progress through the current level, 0..1 (1 at the top level). */
export function levelProgress(xp: number): number {
  const level = levelForXp(xp);
  if (level >= MAX_LEVEL) return 1;
  const from = levelXp[level - 1]!;
  const to = levelXp[level]!;
  return (xp - from) / (to - from);
}

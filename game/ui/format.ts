/** Display formatting shared by the HUD panels. */

const moneyFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number): string {
  return moneyFormat.format(amount);
}

export function formatDistance(metres: number): string {
  if (!Number.isFinite(metres)) return '–';
  return metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`;
}

/** m:ss (absolute value; callers show "late" themselves). */
export function formatClock(seconds: number): string {
  const s = Math.abs(Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatTonnes(kg: number): string {
  return `${(kg / 1000).toFixed(kg % 1000 === 0 ? 0 : 1)} t`;
}

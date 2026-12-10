/** Show previous price only within a 7-day window (Mini App parity). */
export function isPriceChangeFresh(priceChangedAt?: Date | string | null): boolean {
  if (!priceChangedAt) return false;
  const d = typeof priceChangedAt === 'string' ? new Date(priceChangedAt) : priceChangedAt;
  if (Number.isNaN(d.getTime())) return false;
  return Date.now() - d.getTime() <= 7 * 24 * 60 * 60 * 1000;
}

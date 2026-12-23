const KEY = 'tg_guest_favorites';

export function readGuestFavorites(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((value) => Number(value))
      .filter((id) => Number.isFinite(id) && id > 0);
  } catch {
    return [];
  }
}

export function writeGuestFavorites(ids: number[]): void {
  if (typeof window === 'undefined') return;
  const unique = Array.from(new Set(ids.filter((id) => Number.isFinite(id) && id > 0)));
  window.localStorage.setItem(KEY, JSON.stringify(unique));
}

export function isGuestFavorited(listingId: number): boolean {
  return readGuestFavorites().includes(listingId);
}

export function toggleGuestFavorite(listingId: number): boolean {
  const current = readGuestFavorites();
  const next = current.includes(listingId)
    ? current.filter((id) => id !== listingId)
    : [listingId, ...current];
  writeGuestFavorites(next);
  return next.includes(listingId);
}

export function clearGuestFavorites(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(KEY);
}

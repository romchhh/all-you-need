const FAVORITES_STORAGE_KEY = 'ayn_marketplace_favorites';

export function normalizeFavoriteId(id: unknown): number | null {
  const n = typeof id === 'number' ? id : parseInt(String(id ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeFavoriteIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const item of raw) {
    const id = normalizeFavoriteId(item);
    if (id != null && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** Порівняння з урахуванням string/number id з API. */
export function favoriteSetHas(favorites: Set<number>, id: unknown): boolean {
  const listingId = normalizeFavoriteId(id);
  return listingId != null && favorites.has(listingId);
}

/** Telegram id для API: явний аргумент → session → URL. */
export function resolveFavoritesTelegramId(
  telegramId?: string | number | null
): string | null {
  if (telegramId != null && String(telegramId).trim() !== '') {
    return String(telegramId).trim();
  }
  if (typeof window === 'undefined') return null;
  const fromSession = sessionStorage.getItem('telegramId')?.trim();
  if (fromSession) return fromSession;
  const fromUrl = new URLSearchParams(window.location.search).get('telegramId')?.trim();
  return fromUrl || null;
}

/** Отримати favorites з localStorage (швидко). Id завжди number. */
export const getFavoritesFromStorage = (): Set<number> => {
  if (typeof window === 'undefined') {
    return new Set();
  }

  try {
    const stored = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (stored) {
      return new Set(normalizeFavoriteIds(JSON.parse(stored)));
    }
  } catch (error) {
    console.error('[getFavoritesFromStorage] Error reading favorites from localStorage:', error);
  }

  return new Set();
};

/** Зберегти favorites в localStorage */
export const saveFavoritesToStorage = (favorites: Set<number>): void => {
  if (typeof window === 'undefined') return;

  try {
    const favoritesArray = normalizeFavoriteIds(Array.from(favorites));
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoritesArray));
  } catch (error) {
    console.error('Error saving favorites to localStorage:', error);
  }
};

/** Злити локальні id з відповіддю API і зберегти. */
export const mergeFavoritesToStorage = (ids: Iterable<unknown>): Set<number> => {
  const merged = getFavoritesFromStorage();
  for (const raw of ids) {
    const id = normalizeFavoriteId(raw);
    if (id != null) merged.add(id);
  }
  saveFavoritesToStorage(merged);
  return merged;
};

async function postFavoriteToApi(listingId: number, telegramId: string): Promise<boolean> {
  try {
    const res = await fetch('/api/favorites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        telegramId,
        listingId,
      }),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      console.error('[favorites] POST failed', res.status, err);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[favorites] POST error', error);
    return false;
  }
}

async function deleteFavoriteFromApi(listingId: number, telegramId: string): Promise<boolean> {
  try {
    const tid = encodeURIComponent(telegramId);
    const res = await fetch(`/api/favorites?telegramId=${tid}&listingId=${listingId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      console.error('[favorites] DELETE failed', res.status, err);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[favorites] DELETE error', error);
    return false;
  }
}

/** Додати favorite — localStorage + БД */
export const addFavoriteToStorage = async (
  id: number,
  telegramId?: number | string | null
): Promise<boolean> => {
  if (typeof window === 'undefined') return false;

  const listingId = normalizeFavoriteId(id);
  if (listingId == null) return false;

  try {
    const favorites = getFavoritesFromStorage();
    favorites.add(listingId);
    saveFavoritesToStorage(favorites);
  } catch (error) {
    console.error('Error updating localStorage:', error);
  }

  const tid = resolveFavoritesTelegramId(telegramId);
  if (!tid) {
    console.warn('[favorites] add: no telegramId — saved only locally');
    return true;
  }

  return postFavoriteToApi(listingId, tid);
};

/** Видалити favorite — localStorage + БД */
export const removeFavoriteFromStorage = async (
  id: number,
  telegramId?: number | string | null
): Promise<boolean> => {
  if (typeof window === 'undefined') return false;

  const listingId = normalizeFavoriteId(id);
  if (listingId == null) return false;

  try {
    const favorites = getFavoritesFromStorage();
    favorites.delete(listingId);
    saveFavoritesToStorage(favorites);
  } catch (error) {
    console.error('Error updating localStorage:', error);
  }

  const tid = resolveFavoritesTelegramId(telegramId);
  if (!tid) {
    console.warn('[favorites] remove: no telegramId — removed only locally');
    return true;
  }

  return deleteFavoriteFromApi(listingId, tid);
};

/**
 * Підтягнути обране з БД і долити локальні id назад на сервер.
 * Потрібно після логіну / коли telegramId з’явився пізніше за клік по серцю.
 */
export const syncFavoritesWithServer = async (
  telegramId?: string | number | null
): Promise<Set<number>> => {
  const local = getFavoritesFromStorage();
  const tid = resolveFavoritesTelegramId(telegramId);
  if (!tid) return local;

  let fromDb: number[] = [];
  try {
    const res = await fetch(`/api/favorites?telegramId=${encodeURIComponent(tid)}`);
    if (res.ok) {
      const data = (await res.json()) as { favorites?: unknown[] };
      fromDb = normalizeFavoriteIds(data.favorites || []);
    }
  } catch (error) {
    console.error('[favorites] sync GET failed', error);
    return local;
  }

  const merged = mergeFavoritesToStorage(fromDb);
  const dbSet = new Set(fromDb);
  const missingOnServer = Array.from(merged).filter((id) => !dbSet.has(id));

  if (missingOnServer.length > 0) {
    await Promise.allSettled(missingOnServer.map((id) => postFavoriteToApi(id, tid)));
  }

  return merged;
};

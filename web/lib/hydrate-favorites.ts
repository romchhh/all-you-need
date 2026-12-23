import { listFavoriteIds } from '@/lib/favorites';
import { requireSessionUserId } from '@/lib/session-user';
import type { WebListingCard } from '@/lib/home';

export async function hydrateFavoriteFlags<T extends WebListingCard>(cards: T[]): Promise<T[]> {
  if (!cards.length) return cards;
  const userId = await requireSessionUserId();
  if (userId == null) return cards;
  const ids = new Set(await listFavoriteIds(userId));
  return cards.map((card) => ({ ...card, favorited: ids.has(card.id) }));
}

export async function hydrateFavoriteGroups(
  groups: WebListingCard[][],
): Promise<WebListingCard[][]> {
  const flat = groups.flat();
  if (!flat.length) return groups;
  const hydrated = await hydrateFavoriteFlags(flat);
  const byId = new Map(hydrated.map((card) => [card.id, card]));
  return groups.map((group) => group.map((card) => byId.get(card.id) || card));
}

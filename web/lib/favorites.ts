import { prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import { formatPriceLabel, formatRelativeTime } from '@/lib/listing-format';
import { firstPhotoUrl } from '@/lib/media';
import { listingHref } from '@/lib/urls';
import type { Lang } from '@/lib/i18n';
import type { WebListingCard } from '@/lib/home';
import { publicListingWhere } from '@/lib/catalog-filters';

function mapCard(
  row: {
    id: number;
    title: string;
    description?: string | null;
    price: string;
    currency: string | null;
    isFree: boolean;
    location: string;
    images: string;
    optimizedImages: string | null;
    publishedAt: Date | null;
    createdAt: Date;
    category?: string | null;
    subcategory?: string | null;
  },
  lang: Lang,
): WebListingCard {
  const cityRaw = (row.location || '').trim();
  return {
    id: row.id,
    href: listingHref(row.id, row.title),
    title: row.title.replace(/\s+/g, ' ').trim().slice(0, 80),
    priceLabel: formatPriceLabel(row, lang),
    city: cityRaw ? cityLabel(cityRaw.split(',')[0].trim(), lang) : '—',
    imageUrl: firstPhotoUrl(row.optimizedImages, row.images),
    timeAgo: formatRelativeTime(row.publishedAt || row.createdAt, lang),
    category: row.category ?? null,
    subcategory: row.subcategory ?? null,
    description: row.description ?? null,
  };
}

export async function listFavoriteIds(userId: number): Promise<number[]> {
  const rows = await prisma.favorite.findMany({
    where: { userId },
    select: { listingId: true },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map((r) => r.listingId);
}

export async function listFavoriteCards(userId: number, lang: Lang): Promise<WebListingCard[]> {
  const ids = await listFavoriteIds(userId);
  if (ids.length === 0) return [];
  const rows = await prisma.listing.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      title: true,
      description: true,
      price: true,
      currency: true,
      isFree: true,
      location: true,
      images: true,
      optimizedImages: true,
      publishedAt: true,
      createdAt: true,
      category: true,
      subcategory: true,
      status: true,
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids
    .map((id) => byId.get(id))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .map((r) => ({ ...mapCard(r, lang), status: r.status, favorited: true }));
}

export async function toggleFavorite(userId: number, listingId: number): Promise<{ favorited: boolean }> {
  const existing = await prisma.favorite.findUnique({
    where: { userId_listingId: { userId, listingId } },
  });
  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
    return { favorited: false };
  }
  const listing = await prisma.listing.findFirst({
    where: { AND: [publicListingWhere(), { id: listingId }] },
    select: { id: true },
  });
  if (!listing) {
    throw new Error('LISTING_NOT_PUBLIC');
  }
  await prisma.favorite.create({ data: { userId, listingId } });
  return { favorited: true };
}

export async function countPublicFavorites(userId: number): Promise<number> {
  const ids = await listFavoriteIds(userId);
  if (!ids.length) return 0;
  return prisma.listing.count({
    where: { AND: [publicListingWhere(), { id: { in: ids } }] },
  });
}

export async function isFavorited(userId: number, listingId: number): Promise<boolean> {
  const row = await prisma.favorite.findUnique({
    where: { userId_listingId: { userId, listingId } },
    select: { id: true },
  });
  return !!row;
}

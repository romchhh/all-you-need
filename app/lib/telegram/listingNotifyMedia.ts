import { prisma } from '@/lib/prisma';
import { buildListingImageUrl, isSyntheticListingImage } from '@/lib/listings/imageUrl';

function parseImageList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Absolute URL for Telegram sendPhoto.
 * Prefer public static `/listings/*` (nginx) over `/api/images/*`.
 */
export function absoluteListingNotifyPhotoUrl(path: string): string {
  const raw = String(path || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (isSyntheticListingImage(raw)) return '';

  const base = (process.env.WEBAPP_URL || process.env.NEXT_PUBLIC_BASE_URL || '').replace(/\/$/, '');
  if (!base) return '';

  const clean = raw.replace(/^\/+/, '');
  if (clean.startsWith('listings/')) {
    return `${base}/${clean}`;
  }

  const built = buildListingImageUrl(raw);
  if (!built) return '';
  if (built.startsWith('http://') || built.startsWith('https://')) return built;
  return `${base}${built.startsWith('/') ? built : `/${built}`}`;
}

function rankPhotoPath(path: string): number {
  const lower = path.toLowerCase();
  if (/\.(jpe?g|png)$/i.test(lower)) return 0;
  if (/\.webp$/i.test(lower)) return 1;
  return 2;
}

/** First publicly fetchable listing photo for Telegram notify. */
export async function firstListingNotifyPhotoUrl(listingId: number): Promise<string> {
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT images, optimizedImages FROM Listing WHERE id = ?`,
    listingId,
  )) as Array<{ images: string | null; optimizedImages: string | null }>;
  const row = rows[0];
  if (!row) return '';

  const candidates = [...parseImageList(row.images), ...parseImageList(row.optimizedImages)]
    .filter((path) => !isSyntheticListingImage(path))
    .sort((a, b) => rankPhotoPath(a) - rankPhotoPath(b));

  for (const path of candidates) {
    const url = absoluteListingNotifyPhotoUrl(path);
    if (url) return url;
  }
  return '';
}

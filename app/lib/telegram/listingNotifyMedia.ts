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

function publicBaseUrl(): string {
  return (
    process.env.WEBAPP_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_WEBAPP_URL ||
    ''
  ).replace(/\/$/, '');
}

/**
 * Absolute URL candidates for Telegram sendPhoto (first working wins).
 * Prefer public static `/listings/*`, then `/api/images/*`. Skip synthetics / placeholders.
 */
export function absoluteListingNotifyPhotoUrls(path: string): string[] {
  const raw = String(path || '').trim();
  if (!raw) return [];
  if (isSyntheticListingImage(raw)) return [];

  if (/^https?:\/\//i.test(raw)) {
    return [raw];
  }

  const base = publicBaseUrl();
  if (!base) return [];

  const clean = raw.replace(/^\/+/, '').split('?')[0] || '';
  if (!clean) return [];

  const out: string[] = [];
  const push = (url: string) => {
    if (url && !out.includes(url)) out.push(url);
  };

  // Nginx static originals (Telegram fetches reliably; prefer over Next route).
  if (clean.startsWith('listings/')) {
    push(`${base}/${clean}`);
  }

  const built = buildListingImageUrl(raw);
  if (built) {
    if (built.startsWith('http://') || built.startsWith('https://')) {
      push(built);
    } else {
      push(`${base}${built.startsWith('/') ? built : `/${built}`}`);
    }
  }

  return out;
}

function rankPhotoPath(path: string): number {
  const lower = path.toLowerCase();
  // Prefer JPEG originals over webp (Telegram rejects some webp CDNs).
  if (/\.(jpe?g)$/i.test(lower)) return 0;
  if (/\.png$/i.test(lower)) return 1;
  if (/\.webp$/i.test(lower)) return 2;
  return 3;
}

/** Ordered absolute photo URLs for a listing (jpeg first, originals before optimized). */
export async function listingNotifyPhotoUrlCandidates(listingId: number): Promise<string[]> {
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT images, optimizedImages FROM Listing WHERE id = ?`,
    listingId,
  )) as Array<{ images: string | null; optimizedImages: string | null }>;
  const row = rows[0];
  if (!row) return [];

  // Originals first — usually jpeg; optimized often webp.
  const candidates = [...parseImageList(row.images), ...parseImageList(row.optimizedImages)]
    .filter((path) => !isSyntheticListingImage(path))
    .sort((a, b) => rankPhotoPath(a) - rankPhotoPath(b));

  const urls: string[] = [];
  for (const path of candidates) {
    for (const url of absoluteListingNotifyPhotoUrls(path)) {
      if (!urls.includes(url)) urls.push(url);
    }
  }
  return urls;
}

/** First publicly fetchable listing photo for Telegram notify. */
export async function firstListingNotifyPhotoUrl(listingId: number): Promise<string> {
  const urls = await listingNotifyPhotoUrlCandidates(listingId);
  return urls[0] || '';
}

export function absoluteListingNotifyPhotoUrl(path: string): string {
  return absoluteListingNotifyPhotoUrls(path)[0] || '';
}

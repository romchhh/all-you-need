/** Turn a storage path from the shared DB into a URL on the Mini App origin. */

const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'https://tradegrnd.com').replace(/\/$/, '');

export function isSyntheticListingImage(imagePath: string | null | undefined): boolean {
  if (!imagePath) return true;
  const clean = (imagePath.split('?')[0] || imagePath).replace(/^\/+/, '').toLowerCase();
  if (!clean) return true;
  if (clean.includes('tgground')) return true;
  if (clean.includes('mini-logo-placeholder')) return true;
  if (/_default\.jpe?g$/i.test(clean)) return true;
  return false;
}

/** App-relative path (`/api/images/...` or `/business/...`). */
export function toAppPath(imagePath: string | null | undefined): string {
  if (!imagePath) return '';
  if (isSyntheticListingImage(imagePath)) return '';
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) return imagePath;
  if (imagePath.startsWith('/uploads/')) return imagePath;
  if (imagePath.startsWith('data:')) return imagePath;
  // Shared with Mini App public/ (served from NEXT_PUBLIC_APP_URL)
  if (
    imagePath.startsWith('/listings/') ||
    imagePath.startsWith('/avatars/') ||
    imagePath.startsWith('/business/')
  ) {
    return imagePath;
  }

  const cleanPath = (imagePath.split('?')[0] || imagePath).replace(/^\/+/, '');
  if (!cleanPath) return '';

  if (cleanPath.startsWith('uploads/')) {
    return `/${cleanPath}`;
  }
  if (
    cleanPath.startsWith('business/') ||
    cleanPath.startsWith('avatars/') ||
    cleanPath.startsWith('listings/')
  ) {
    return `/${cleanPath}`;
  }
  if (cleanPath.includes('parsed_photos')) {
    const match = cleanPath.match(/(?:^|\/)parsed_photos\/(.+)$/);
    return match?.[1] ? `/api/parsed-images/${match[1]}` : '';
  }
  if (cleanPath.startsWith('api/images/') || cleanPath.startsWith('images/')) {
    return `/${cleanPath}`;
  }
  return `/api/images/${cleanPath}`;
}

export function toPublicUrl(imagePath: string | null | undefined): string | null {
  const path = toAppPath(imagePath);
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  // Local-only web uploads stay on web origin; shared Mini App paths use APP_ORIGIN
  if (path.startsWith('/uploads/')) {
    return path;
  }
  return `${APP_ORIGIN}${path}`;
}

export function parseImageList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
      }
    } catch {
      return [];
    }
  }
  return [trimmed];
}

export function firstPhotoUrl(...raws: Array<string | null | undefined>): string | null {
  for (const raw of raws) {
    for (const item of parseImageList(raw)) {
      const url = toPublicUrl(item);
      if (url) return url;
    }
  }
  return null;
}

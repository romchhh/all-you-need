/** Turn a storage path from the shared DB into a browser URL (one file, no copies). */

const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'https://tradegrnd.com').replace(/\/$/, '');

/** Docker mounts shared public/listings into web → serve same-origin. */
function preferSameOriginMedia(): boolean {
  return Boolean(
    process.env.LISTINGS_UPLOAD_DIR ||
      process.env.AVATARS_UPLOAD_DIR ||
      process.env.MEDIA_SAME_ORIGIN === '1',
  );
}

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
  const trimmed = String(imagePath).trim();
  if (!trimmed) return '';

  // Remote / data URLs first (Google OAuth avatars, etc.) — never run listing synthetic filters
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }

  // Mini App sometimes stores emoji placeholders as "avatar"
  if (/^[\p{Emoji}\p{So}\s]+$/u.test(trimmed) || trimmed === '👤') {
    return '';
  }

  if (isSyntheticListingImage(trimmed)) return '';
  if (trimmed.startsWith('/uploads/')) return trimmed;
  // Shared with Mini App public/ (listings / avatars / business)
  if (
    trimmed.startsWith('/listings/') ||
    trimmed.startsWith('/avatars/') ||
    trimmed.startsWith('/business/')
  ) {
    return trimmed;
  }

  const cleanPath = (trimmed.split('?')[0] || trimmed).replace(/^\/+/, '');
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
  // Mini App filenames without folder: avatar_123.webp / avatar_user_1.jpg
  if (/^avatar[_-]/.test(cleanPath)) {
    return `/avatars/${cleanPath}`;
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
  // Legacy local-only paths (should not be written anymore)
  if (path.startsWith('/uploads/')) {
    return path;
  }
  // Shared media: same-origin when volume is mounted; else Mini App origin
  if (
    path.startsWith('/listings/') ||
    path.startsWith('/avatars/') ||
    path.startsWith('/business/')
  ) {
    if (preferSameOriginMedia()) return path;
    return `${APP_ORIGIN}${path}`;
  }
  return `${APP_ORIGIN}${path}`;
}

export function parseImageList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '[]' || trimmed === 'null') return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter((item) => item.length > 0 && !isSyntheticListingImage(item));
      }
    } catch {
      return [];
    }
  }
  return isSyntheticListingImage(trimmed) ? [] : [trimmed];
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

/** Turn a storage path from the shared DB into a browser URL (one file, no copies). */

const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'https://tradegrnd.com').replace(/\/$/, '');

/** Public host for absolute URLs (Telegram moderation, emails). Prefer web site. */
function absoluteMediaOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.WEBAPP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    APP_ORIGIN;
  const cleaned = String(raw).replace(/\/$/, '');
  if (/localhost|127\.0\.0\.1/i.test(cleaned) && process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  }
  return cleaned || APP_ORIGIN;
}

/**
 * Browser/img src must be same-origin so locally saved files under public/
 * (or LISTINGS/AVATARS_UPLOAD_DIR mounts) actually load.
 * Absolute Mini App origin is only for emails / Telegram / cross-host links.
 */
function preferSameOriginMedia(): boolean {
  if (process.env.MEDIA_SAME_ORIGIN === '0') return false;
  return true;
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
    // Served by web /api/images with parsed_photos fallback (no separate route)
    return match?.[1] ? `/api/images/parsed-images/${match[1]}` : '';
  }
  if (cleanPath.startsWith('api/parsed-images/')) {
    return `/api/images/parsed-images/${cleanPath.slice('api/parsed-images/'.length)}`;
  }
  if (cleanPath.startsWith('api/images/') || cleanPath.startsWith('images/')) {
    return `/${cleanPath}`;
  }
  return `/api/images/${cleanPath}`;
}

export function toPublicUrl(
  imagePath: string | null | undefined,
  opts?: { absolute?: boolean; cacheBust?: string | number | null },
): string | null {
  const path = toAppPath(imagePath);
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }

  let resolved = path;
  if (opts?.cacheBust != null && String(opts.cacheBust).length > 0) {
    const sep = resolved.includes('?') ? '&' : '?';
    resolved = `${resolved}${sep}v=${encodeURIComponent(String(opts.cacheBust))}`;
  }

  // Legacy local-only paths
  if (resolved.startsWith('/uploads/')) {
    return resolved;
  }

  // Proxy via /api/images so files in AVATARS/LISTINGS_UPLOAD_DIR or
  // ../app/public are found even when web/public is empty (local monorepo).
  if (
    resolved.startsWith('/listings/') ||
    resolved.startsWith('/avatars/') ||
    resolved.startsWith('/business/')
  ) {
    resolved = `/api/images${resolved}`;
  }

  if (preferSameOriginMedia() && !opts?.absolute) {
    return resolved;
  }

  if (opts?.absolute || !preferSameOriginMedia()) {
    return `${absoluteMediaOrigin()}${resolved}`;
  }

  return resolved;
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

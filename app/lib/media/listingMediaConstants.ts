/** HTTP-кеш для content-hashed / versioned listing files (CDN + браузер). */
export const LISTING_MEDIA_CACHE_CONTROL =
  'public, max-age=31536000, immutable, stale-while-revalidate=2592000';

/** Avatars/business logos are replaced in place — short cache, always revalidate. */
export const AVATAR_MEDIA_CACHE_CONTROL = 'public, max-age=60, must-revalidate';

export const LISTING_MEDIA_URL_PATTERNS = [
  '/api/images/',
  '/api/parsed-images/',
  '/listings/',
  '/avatars/',
  '/images/',
] as const;

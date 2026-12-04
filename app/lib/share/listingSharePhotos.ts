import { basename } from 'path';
import { buildListingImageUrl } from '@/lib/listings/imageUrl';
import {
  parseJsonArrayField,
  resolveStoredListingImagePath,
} from '@/lib/listings/imageStorage';

function absoluteImageUrl(path: string): string {
  const built = buildListingImageUrl(path);
  if (!built) return '';
  if (built.startsWith('http')) return built;
  const base = (process.env.WEBAPP_URL || process.env.NEXT_PUBLIC_BASE_URL || '').replace(/\/$/, '');
  return base ? `${base}${built.startsWith('/') ? built : `/${built}`}` : built;
}

/** Ключ для порівняння шляхів клієнт ↔ БД (optimized /api/images / basename). */
export function normalizeSharePhotoKey(path: string): string {
  const cleaned = String(path || '')
    .trim()
    .split('?')[0]
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^\/+/, '')
    .replace(/^api\/images\//i, '')
    .replace(/^api\/parsed-images\//i, 'parsed_photos/')
    .replace(/^database\//i, '')
    .toLowerCase();
  return cleaned;
}

function registerPhotoKeys(map: Map<string, string>, raw: string, abs: string) {
  const variants = [
    raw,
    abs,
    buildListingImageUrl(raw),
    resolveStoredListingImagePath(raw),
    normalizeSharePhotoKey(raw),
    basename(raw.split('?')[0] || raw),
    basename(normalizeSharePhotoKey(raw)),
  ];
  for (const key of variants) {
    const k = String(key || '').trim();
    if (!k) continue;
    map.set(k, abs);
    map.set(k.toLowerCase(), abs);
    const norm = normalizeSharePhotoKey(k);
    if (norm) map.set(norm, abs);
  }
}

function sourceImageList(imagesJson: unknown, optimizedJson: unknown): string[] {
  const original = parseJsonArrayField(imagesJson).filter((v): v is string => typeof v === 'string');
  const optimized = parseJsonArrayField(optimizedJson).filter((v): v is string => typeof v === 'string');
  // Як у listings API: показуємо optimized, якщо є
  const source = optimized.length > 0 ? optimized : original;
  return resolveStoredListingImagesSafe(source);
}

function resolveStoredListingImagesSafe(images: string[]): string[] {
  const out: string[] = [];
  for (const img of images) {
    const resolved = resolveStoredListingImagePath(img) || img;
    if (resolved && buildListingImageUrl(resolved)) out.push(resolved);
  }
  // Якщо resolve все відсіяв — лишаємо сирі валідні
  if (out.length === 0) {
    for (const img of images) {
      if (img && buildListingImageUrl(img)) out.push(img);
    }
  }
  return out;
}

function lookupPhoto(map: Map<string, string>, requested: string): string {
  const raw = String(requested || '').trim();
  if (!raw) return '';
  return (
    map.get(raw) ||
    map.get(raw.toLowerCase()) ||
    map.get(normalizeSharePhotoKey(raw)) ||
    map.get(basename(raw.split('?')[0] || raw)) ||
    map.get(basename(normalizeSharePhotoKey(raw))) ||
    ''
  );
}

/**
 * Абсолютні URL фото для share/distribute.
 * Враховує optimizedImages і нормалізує шляхи клієнта (інакше завжди падає на головне / порожньо).
 */
export function resolveListingSharePhotoUrls(opts: {
  imagesJson: unknown;
  optimizedImagesJson?: unknown;
  requestedPaths?: unknown;
  requestedIndexes?: unknown;
}): string[] {
  const original = parseJsonArrayField(opts.imagesJson).filter((v): v is string => typeof v === 'string');
  const optimized = parseJsonArrayField(opts.optimizedImagesJson).filter(
    (v): v is string => typeof v === 'string'
  );
  const displayList = sourceImageList(opts.imagesJson, opts.optimizedImagesJson);

  const byKey = new Map<string, string>();
  const absByIndex: string[] = [];

  for (let i = 0; i < displayList.length; i++) {
    const raw = displayList[i];
    const abs = absoluteImageUrl(raw);
    if (!abs) continue;
    absByIndex[i] = abs;
    registerPhotoKeys(byKey, raw, abs);
    if (original[i]) registerPhotoKeys(byKey, original[i], abs);
    if (optimized[i]) registerPhotoKeys(byKey, optimized[i], abs);
  }

  // Також проіндексувати всі оригінали/optimized, навіть якщо не в displayList
  for (const raw of [...optimized, ...original]) {
    const abs = absoluteImageUrl(resolveStoredListingImagePath(raw) || raw);
    if (!abs) continue;
    registerPhotoKeys(byKey, raw, abs);
  }

  const out: string[] = [];
  const push = (url: string) => {
    if (url && !out.includes(url)) out.push(url);
  };

  if (Array.isArray(opts.requestedIndexes)) {
    for (const item of opts.requestedIndexes) {
      const idx = Number(item);
      if (!Number.isFinite(idx) || idx < 0) continue;
      if (absByIndex[idx]) push(absByIndex[idx]);
    }
  }

  if (Array.isArray(opts.requestedPaths)) {
    for (const item of opts.requestedPaths) {
      push(lookupPhoto(byKey, String(item)));
    }
  }

  if (out.length > 0) return out.slice(0, 10);

  // Запит був, але нічого не зматчилось / порожній запит → перше доступне
  for (const url of absByIndex) {
    if (url) push(url);
  }
  if (out.length > 0) return out.slice(0, 10);

  for (const raw of displayList.length ? displayList : [...optimized, ...original]) {
    push(absoluteImageUrl(resolveStoredListingImagePath(raw) || raw));
  }
  return out.slice(0, 10);
}

export function firstListingSharePhotoUrl(opts: {
  imagesJson: unknown;
  optimizedImagesJson?: unknown;
  requestedPaths?: unknown;
  requestedIndexes?: unknown;
}): string {
  return resolveListingSharePhotoUrls(opts)[0] || '';
}

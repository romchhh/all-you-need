import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { randomBytes } from 'crypto';

/**
 * Always write into the shared Mini App listings tree so bot/app/web
 * reference one file path in DB — never duplicate into web-only /uploads.
 * Docker: LISTINGS_UPLOAD_DIR=/app/public/listings/web (same as cwd/public/listings/web).
 */
function resolveListingsRoot(): { absDir: string; publicPrefix: string } {
  const publicPrefix = process.env.LISTINGS_PUBLIC_PREFIX || '/listings/web';
  // Prefer cwd-scoped public/ so Turbopack can trace a fixed subtree.
  const scoped = path.join(process.cwd(), 'public', 'listings', 'web');
  const absDir = process.env.LISTINGS_UPLOAD_DIR || scoped;
  return { absDir, publicPrefix };
}

function isDataUrl(value: string) {
  return value.startsWith('data:image/');
}

function parseDataUrl(dataUrl: string): { buffer: Buffer; ext: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  try {
    return { buffer: Buffer.from(match[2], 'base64'), ext };
  } catch {
    return null;
  }
}

const MAX_LISTING_IMAGE_BYTES = 8 * 1024 * 1024;

function extFromMime(mime: string, fallbackName = ''): string {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  const fromName = fallbackName.toLowerCase().match(/\.(png|webp|gif|jpe?g)$/);
  if (fromName) return fromName[1] === 'jpeg' ? 'jpg' : fromName[1];
  return 'jpg';
}

async function writeListingBuffer(
  userId: number,
  buffer: Buffer,
  ext: string,
): Promise<string | null> {
  if (!buffer.length || buffer.length > MAX_LISTING_IMAGE_BYTES) return null;
  const { absDir, publicPrefix } = resolveListingsRoot();
  const dir = path.join(/* turbopackIgnore: true */ absDir, String(userId));
  await mkdir(dir, { recursive: true });
  const filename = `${Date.now()}_${randomBytes(4).toString('hex')}.${ext}`;
  await writeFile(path.join(/* turbopackIgnore: true */ dir, filename), buffer);
  return `${publicPrefix}/${userId}/${filename}`;
}

export type ListingImagePart =
  | { kind: 'url'; value: string }
  | { kind: 'file'; file: File };

/** Persist ordered photos (existing URLs, data URLs, or uploaded files). */
export async function persistListingImageParts(
  userId: number,
  parts: ListingImagePart[],
): Promise<string[]> {
  if (!parts.length) return [];
  const out: string[] = [];
  for (const part of parts.slice(0, 10)) {
    if (part.kind === 'file') {
      const mime = part.file.type || 'image/jpeg';
      if (mime && !mime.startsWith('image/') && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(part.file.name)) {
        continue;
      }
      const buffer = Buffer.from(await part.file.arrayBuffer());
      const stored = await writeListingBuffer(userId, buffer, extFromMime(mime, part.file.name));
      if (stored) out.push(stored);
      continue;
    }
    const value = String(part.value || '').trim();
    if (!value) continue;
    if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')) {
      out.push(value);
      continue;
    }
    if (!isDataUrl(value)) continue;
    const parsed = parseDataUrl(value);
    if (!parsed) continue;
    const stored = await writeListingBuffer(userId, parsed.buffer, parsed.ext);
    if (stored) out.push(stored);
  }
  return out;
}

/** Persist data-URL images; keep http(s) and relative paths as-is (no re-copy). */
export async function persistListingImages(
  userId: number,
  images: string[],
): Promise<string[]> {
  return persistListingImageParts(
    userId,
    images.map((value) => ({ kind: 'url' as const, value })),
  );
}

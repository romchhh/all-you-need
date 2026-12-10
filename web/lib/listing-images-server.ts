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

/** Persist data-URL images; keep http(s) and relative paths as-is (no re-copy). */
export async function persistListingImages(
  userId: number,
  images: string[],
): Promise<string[]> {
  if (!images.length) return [];
  const { absDir, publicPrefix } = resolveListingsRoot();
  const dir = path.join(/* turbopackIgnore: true */ absDir, String(userId));
  await mkdir(dir, { recursive: true });

  const out: string[] = [];
  for (const raw of images.slice(0, 10)) {
    const value = String(raw || '').trim();
    if (!value) continue;
    // Already stored (shared path, absolute URL, or prior upload) — keep one DB pointer
    if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')) {
      out.push(value);
      continue;
    }
    if (!isDataUrl(value)) continue;
    const parsed = parseDataUrl(value);
    if (!parsed) continue;
    if (parsed.buffer.length > 6 * 1024 * 1024) continue;
    const filename = `${Date.now()}_${randomBytes(4).toString('hex')}.${parsed.ext}`;
    await writeFile(path.join(/* turbopackIgnore: true */ dir, filename), parsed.buffer);
    out.push(`${publicPrefix}/${userId}/${filename}`);
  }
  return out;
}

import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { existsSync } from 'fs';
import { randomBytes } from 'crypto';

/**
 * Prefer shared Mini App listings dir so web + app serve the same files.
 * Docker sets LISTINGS_UPLOAD_DIR=/app/public/listings/web
 */
function resolveListingsRoot(): { absDir: string; publicPrefix: string } {
  if (process.env.LISTINGS_UPLOAD_DIR) {
    return {
      absDir: process.env.LISTINGS_UPLOAD_DIR,
      publicPrefix: process.env.LISTINGS_PUBLIC_PREFIX || '/listings/web',
    };
  }
  const shared = path.join(process.cwd(), '..', 'app', 'public', 'listings', 'web');
  if (existsSync(path.join(process.cwd(), '..', 'app', 'public', 'listings'))) {
    return { absDir: shared, publicPrefix: '/listings/web' };
  }
  return {
    absDir: path.join(process.cwd(), 'public', 'uploads', 'listings'),
    publicPrefix: '/uploads/listings',
  };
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

/** Persist data-URL images; keep http(s) and relative paths as-is. */
export async function persistListingImages(
  userId: number,
  images: string[],
): Promise<string[]> {
  if (!images.length) return [];
  const { absDir, publicPrefix } = resolveListingsRoot();
  const dir = path.join(absDir, String(userId));
  await mkdir(dir, { recursive: true });

  const out: string[] = [];
  for (const raw of images.slice(0, 10)) {
    const value = String(raw || '').trim();
    if (!value) continue;
    if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')) {
      out.push(value);
      continue;
    }
    if (!isDataUrl(value)) continue;
    const parsed = parseDataUrl(value);
    if (!parsed) continue;
    if (parsed.buffer.length > 6 * 1024 * 1024) continue;
    const filename = `${Date.now()}_${randomBytes(4).toString('hex')}.${parsed.ext}`;
    await writeFile(path.join(dir, filename), parsed.buffer);
    out.push(`${publicPrefix}/${userId}/${filename}`);
  }
  return out;
}

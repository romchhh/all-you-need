import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { randomBytes } from 'crypto';

const UPLOAD_ROOT = path.join(process.cwd(), 'public', 'uploads', 'listings');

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
  const dir = path.join(UPLOAD_ROOT, String(userId));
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
    out.push(`/uploads/listings/${userId}/${filename}`);
  }
  return out;
}

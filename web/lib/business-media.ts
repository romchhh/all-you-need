import { mkdir, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

const MAX_BYTES = 12 * 1024 * 1024;
const VALID_EXT = ['jpg', 'jpeg', 'png', 'webp'] as const;

function resolveBusinessRoot(): string {
  if (process.env.BUSINESS_UPLOAD_DIR) {
    return process.env.BUSINESS_UPLOAD_DIR;
  }
  const shared = path.join(process.cwd(), '..', 'app', 'public', 'business');
  const scoped = path.join(process.cwd(), 'public', 'business');
  return existsSync(path.dirname(shared)) ? shared : scoped;
}

function sniffExt(bytes: Buffer, fallback: string): string {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return VALID_EXT.includes(fallback as (typeof VALID_EXT)[number]) ? fallback : 'jpg';
}

export async function saveBusinessImage(
  file: Blob,
  prefix: 'logo' | 'cover',
): Promise<string> {
  if (file.size > MAX_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }
  const absDir = resolveBusinessRoot();
  await mkdir(absDir, { recursive: true });

  const originalName =
    'name' in file && typeof (file as File).name === 'string' ? (file as File).name : `${prefix}.jpg`;
  const extension = originalName.split('.').pop()?.toLowerCase() || 'jpg';
  const bytes = Buffer.from(await file.arrayBuffer());
  const finalExt = sniffExt(bytes, extension === 'jpeg' ? 'jpg' : extension);
  const filename = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${finalExt}`;
  await writeFile(path.join(/* turbopackIgnore: true */ absDir, filename), bytes);
  return `/business/${filename}`;
}

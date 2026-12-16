import { NextRequest, NextResponse } from 'next/server';
import { createReadStream, existsSync, statSync } from 'fs';
import { join, normalize, extname, sep } from 'path';
import { Readable } from 'stream';

function mimeByExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.webp':
      return 'image/webp';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.gif':
      return 'image/gif';
    default:
      return 'application/octet-stream';
  }
}

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

function isSafeFile(abs: string): boolean {
  try {
    return existsSync(abs) && statSync(abs).isFile();
  } catch {
    return false;
  }
}

function underRoot(abs: string, root: string): boolean {
  const rootWithSep = root.endsWith(sep) ? root : `${root}${sep}`;
  const normalized = normalize(abs);
  return normalized.startsWith(rootWithSep) || normalized === root;
}

/**
 * Resolve marketplace media from:
 * - web/public
 * - ../app/public (monorepo)
 * - AVATARS_UPLOAD_DIR / LISTINGS_UPLOAD_DIR env mounts
 * - listings/originals → optimized / flat / database/parsed_photos
 */
function resolveMediaAbsolutePath(imagePath: string): string | null {
  let normalized = imagePath.split('?')[0].replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) return null;

  // /api/parsed-images/foo.jpg → try as listings basename + parsed_photos
  if (normalized.startsWith('parsed-images/')) {
    normalized = normalized.slice('parsed-images/'.length);
  }

  const parts = normalized.split('/').filter(Boolean);
  if (!parts.every((p) => SAFE_SEGMENT.test(p) || p === 'listings' || p === 'avatars' || p === 'business' || p === 'originals' || p === 'optimized' || p === 'web' || p === 'images')) {
    // Allow numeric userId segments under listings/web/{id}/
    if (!parts.every((p) => SAFE_SEGMENT.test(p) || /^\d+$/.test(p))) return null;
  }

  const webPublic = join(process.cwd(), 'public');
  const appPublic = join(process.cwd(), '..', 'app', 'public');
  const avatarsEnv = process.env.AVATARS_UPLOAD_DIR || '';
  const listingsEnv = process.env.LISTINGS_UPLOAD_DIR || '';
  // LISTINGS_UPLOAD_DIR is often .../listings/web — parent is listings root
  const listingsRootEnv = listingsEnv
    ? normalize(listingsEnv.endsWith(`${sep}web`) || listingsEnv.endsWith('/web')
        ? join(listingsEnv, '..')
        : listingsEnv)
    : '';
  const businessEnv = process.env.BUSINESS_UPLOAD_DIR || '';

  const roots: string[] = [webPublic, appPublic];
  if (avatarsEnv) roots.push(normalize(avatarsEnv));
  if (listingsEnv) roots.push(normalize(listingsEnv));
  if (listingsRootEnv) roots.push(listingsRootEnv);
  if (businessEnv) roots.push(normalize(businessEnv));

  const tryPaths: string[] = [];

  for (const root of roots) {
    tryPaths.push(join(root, normalized));
    // When AVATARS_UPLOAD_DIR is the avatars folder itself
    if (normalized.startsWith('avatars/') && avatarsEnv) {
      tryPaths.push(join(normalize(avatarsEnv), normalized.slice('avatars/'.length)));
    }
    if (normalized.startsWith('business/') && businessEnv) {
      tryPaths.push(join(normalize(businessEnv), normalized.slice('business/'.length)));
    }
    if (normalized.startsWith('listings/') && listingsRootEnv) {
      tryPaths.push(join(listingsRootEnv, normalized.slice('listings/'.length)));
    }
    if (normalized.startsWith('listings/web/') && listingsEnv) {
      tryPaths.push(join(normalize(listingsEnv), normalized.slice('listings/web/'.length)));
    }
  }

  // Fallback: strip listings/ prefix under public/listings
  if (normalized.startsWith('listings/')) {
    const rest = normalized.slice('listings/'.length);
    tryPaths.push(join(webPublic, 'listings', rest));
    tryPaths.push(join(appPublic, 'listings', rest));
  }

  // originals → optimized / flat
  if (parts[0] === 'listings' && parts[1] === 'originals' && parts[2]) {
    const base = parts[2];
    const stem = base.replace(/\.[^.]+$/, '');
    const alts = [
      `listings/optimized/${stem}.webp`,
      `listings/optimized/${base}`,
      `listings/${base}`,
    ];
    for (const alt of alts) {
      tryPaths.push(join(webPublic, alt));
      tryPaths.push(join(appPublic, alt));
      if (listingsRootEnv) tryPaths.push(join(listingsRootEnv, alt.replace(/^listings\//, '')));
    }
    const parsedCandidates = [
      join(process.cwd(), '..', 'database', 'parsed_photos', base),
      join(process.cwd(), '..', 'app', '..', 'database', 'parsed_photos', base),
      join(process.cwd(), 'database', 'parsed_photos', base),
    ];
    tryPaths.push(...parsedCandidates);
  }

  // Bare filename that came from /api/parsed-images/{file}
  if (!normalized.includes('/') || normalized.startsWith('parsed-images/')) {
    const base = parts[parts.length - 1];
    if (base && SAFE_SEGMENT.test(base)) {
      tryPaths.push(
        join(process.cwd(), '..', 'database', 'parsed_photos', base),
        join(appPublic, 'listings', 'optimized', base),
        join(appPublic, 'listings', base),
      );
    }
  }

  for (const candidate of tryPaths.map((p) => normalize(p))) {
    if (!isSafeFile(candidate)) continue;
    // Path traversal: must be under one of known roots or parsed_photos
    const allowed =
      roots.some((r) => r && underRoot(candidate, r)) ||
      candidate.includes(`${sep}parsed_photos${sep}`) ||
      candidate.includes('/parsed_photos/');
    if (!allowed) continue;
    return candidate;
  }

  return null;
}

/**
 * Serve listing / avatar / business media.
 * Paths like /api/images/listings/web/1/foo.jpg or /api/images/business/logo_….jpg
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    const { path: parts } = await params;
    let imagePath = Array.isArray(parts) ? parts.join('/') : String(parts || '');
    if (imagePath.startsWith('api/images/')) {
      imagePath = imagePath.slice('api/images/'.length);
    }
    imagePath = imagePath.replace(/^\/+/, '');

    if (!imagePath || imagePath.includes('..')) {
      return new NextResponse('Not Found', { status: 404 });
    }

    const fullPath = resolveMediaAbsolutePath(imagePath);
    if (!fullPath) {
      return new NextResponse('Not Found', { status: 404 });
    }

    const stream = createReadStream(fullPath);
    const webStream = Readable.toWeb(stream) as ReadableStream;
    const isAvatarOrBusiness =
      imagePath.startsWith('avatars/') || imagePath.startsWith('business/');
    return new NextResponse(webStream, {
      headers: {
        'Content-Type': mimeByExt(extname(fullPath)),
        'Cache-Control': isAvatarOrBusiness
          ? 'public, max-age=60, must-revalidate'
          : 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch (error) {
    console.error('[GET /api/images]', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { createReadStream, existsSync, statSync } from 'fs';
import { join, normalize, extname } from 'path';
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

/**
 * Serve listing media for Telegram / CDN.
 * Paths like /api/images/listings/web/1/foo.jpg → public/listings/web/1/foo.jpg
 * Also accepts listings/... without the listings/ prefix duplication.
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

    const publicRoot = join(process.cwd(), 'public');
    const candidates = [
      join(publicRoot, imagePath),
      join(publicRoot, 'listings', imagePath.replace(/^listings\//, '')),
      // Shared Mini App public tree (monorepo)
      join(process.cwd(), '..', 'app', 'public', imagePath),
      join(process.cwd(), '..', 'app', 'public', 'listings', imagePath.replace(/^listings\//, '')),
    ].map((p) => normalize(p));

    const fullPath = candidates.find((p) => {
      try {
        return existsSync(p) && statSync(p).isFile();
      } catch {
        return false;
      }
    });

    if (!fullPath) {
      return new NextResponse('Not Found', { status: 404 });
    }

    const stream = createReadStream(fullPath);
    const webStream = Readable.toWeb(stream) as ReadableStream;
    return new NextResponse(webStream, {
      headers: {
        'Content-Type': mimeByExt(extname(fullPath)),
        'Cache-Control': imagePath.startsWith('avatars/') || imagePath.startsWith('business/')
          ? 'public, max-age=60, must-revalidate'
          : 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch (error) {
    console.error('[GET /api/images]', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma, executeWithRetry } from '@/lib/prisma';
import { buildListingImageUrl, firstRealListingImage } from '@/lib/listings/imageUrl';
import { parseJsonArrayField } from '@/lib/listings/imageStorage';

export const dynamic = 'force-dynamic';

/**
 * Коротке посилання на перше фото оголошення: /p/{listingId}
 * Для шаблону «Написати продавцю» замість довгого /api/images/listings/originals/...
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const listingId = parseInt(id, 10);
    if (!Number.isFinite(listingId) || listingId <= 0) {
      return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
    }

    const rows = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT images, optimizedImages FROM Listing WHERE id = ? LIMIT 1`,
        listingId
      )
    )) as Array<{ images: string | null; optimizedImages: string | null }>;

    const row = rows[0];
    if (!row) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    const images = parseJsonArrayField(row.optimizedImages).length
      ? parseJsonArrayField(row.optimizedImages)
      : parseJsonArrayField(row.images);
    const imagePaths = images.filter((v): v is string => typeof v === 'string');
    const relative =
      firstRealListingImage({ images: imagePaths }) ||
      (imagePaths[0] ? buildListingImageUrl(imagePaths[0]) : '');

    if (!relative) {
      return NextResponse.json({ error: 'no_image' }, { status: 404 });
    }

    const base = (
      process.env.WEBAPP_URL ||
      process.env.NEXT_PUBLIC_BASE_URL ||
      process.env.NEXT_PUBLIC_WEBAPP_URL ||
      'https://tradegrnd.com'
    ).replace(/\/$/, '');

    const target = relative.startsWith('http')
      ? relative
      : `${base}${relative.startsWith('/') ? relative : `/${relative}`}`;

    return NextResponse.redirect(target, 302);
  } catch (error) {
    console.error('[p photo redirect]', error);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

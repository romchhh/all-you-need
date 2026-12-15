import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { createListingForUser } from '@/lib/listings';
import { persistListingImages } from '@/lib/listing-images-server';
import { submitWebListingToModeration } from '@/lib/moderation/submit-to-moderation';

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const location = String(body.location || '').trim();
    const category = String(body.category || '').trim();
    const isFree = !!body.isFree;
    const price = String(body.price || '').trim();
    const rawImages = Array.isArray(body.images) ? body.images.map(String) : [];

    if (!title || title.length < 3) {
      return NextResponse.json({ error: 'Назва занадто коротка' }, { status: 400 });
    }
    if (!description || description.length < 10) {
      return NextResponse.json({ error: 'Опис занадто короткий' }, { status: 400 });
    }
    if (!location || !category) {
      return NextResponse.json({ error: 'Заповніть обовʼязкові поля' }, { status: 400 });
    }
    if (!isFree && !price) {
      return NextResponse.json({ error: 'Вкажіть ціну' }, { status: 400 });
    }
    if (rawImages.length === 0 && category !== 'services_work') {
      return NextResponse.json({ error: 'Додайте хоча б одне фото' }, { status: 400 });
    }

    const images = await persistListingImages(userId, rawImages);

    const listing = await createListingForUser(userId, {
      title,
      description,
      price,
      currency: String(body.currency || 'EUR'),
      isFree,
      category,
      subcategory: body.subcategory ? String(body.subcategory) : undefined,
      location,
      condition: body.condition ? String(body.condition) : undefined,
      autoRenew: !!body.autoRenew,
      profileType: body.profileType === 'business' ? 'business' : 'personal',
      imagesJson: JSON.stringify(images),
    });

    // Fire-and-forget Telegram + admin moderation queue (non-blocking for client)
    void submitWebListingToModeration(listing.id, false).catch((err) => {
      console.error('[POST /api/listings] moderation notify failed', err);
    });

    return NextResponse.json({ ok: true, id: listing.id, title: listing.title });
  } catch (error) {
    console.error('[POST /api/listings]', error);
    if (error instanceof Error && error.message === 'NEEDS_PACKAGE') {
      return NextResponse.json(
        {
          error: 'Немає доступних оголошень. Купіть пакет.',
          needsPackage: true,
        },
        { status: 402 },
      );
    }
    return NextResponse.json({ error: 'Не вдалося створити оголошення' }, { status: 500 });
  }
}

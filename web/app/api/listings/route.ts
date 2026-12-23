import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { countCatalog, createListingForUser, listCatalog, listPublicCardsByIds } from '@/lib/listings';
import { persistListingImages } from '@/lib/listing-images-server';
import { submitWebListingToModeration } from '@/lib/moderation/submit-to-moderation';
import { getRequestCity } from '@/lib/request-city';
import { getRequestLang } from '@/lib/request-lang';
import { hydrateFavoriteFlags } from '@/lib/hydrate-favorites';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const lang = await getRequestLang(sp.get('lang'));
    const city = await getRequestCity(sp.get('city'));
    const sortRaw = sp.get('sort') || 'newest';
    const sort =
      sortRaw === 'popular' || sortRaw === 'price_low' || sortRaw === 'price_high'
        ? sortRaw
        : 'newest';
    const idsRaw = (sp.get('ids') || '').trim();
    if (idsRaw) {
      const ids = idsRaw
        .split(',')
        .map((value) => Number(value.trim()))
        .filter((id) => Number.isFinite(id) && id > 0)
        .slice(0, 80);
      const cards = await hydrateFavoriteFlags(
        await listPublicCardsByIds(ids, lang, { includeUnavailable: true }),
      );
      return NextResponse.json({ cards, total: cards.length, offset: 0, limit: cards.length });
    }

    const offset = Math.max(0, Number(sp.get('offset') || 0) || 0);
    const limit = Math.min(60, Math.max(1, Number(sp.get('limit') || 24) || 24));
    const priceMin = Number(sp.get('priceMin'));
    const priceMax = Number(sp.get('priceMax'));
    const query = {
      lang,
      search: sp.get('q') || undefined,
      categorySlug: sp.get('category') || undefined,
      subcategory: sp.get('sub') || undefined,
      freeOnly: sp.get('free') === '1' || sp.get('free') === 'true',
      city,
      sort,
      offset,
      limit,
      condition: sp.get('condition') || undefined,
      currency: sp.get('currency') || undefined,
      priceMin: Number.isFinite(priceMin) && sp.get('priceMin') ? priceMin : undefined,
      priceMax: Number.isFinite(priceMax) && sp.get('priceMax') ? priceMax : undefined,
    } as const;

    const [cards, total] = await Promise.all([
      hydrateFavoriteFlags(await listCatalog(query)),
      countCatalog(query),
    ]);
    return NextResponse.json({ cards, total, offset, limit });
  } catch (error) {
    console.error('[GET /api/listings]', error);
    return NextResponse.json({ cards: [], total: 0 }, { status: 500 });
  }
}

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
    const isNegotiable = !!body.isNegotiable;
    const price = isNegotiable ? 'Договір' : String(body.price || '').trim();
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
    if (!isFree && !isNegotiable && !price) {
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
    if (error instanceof Error && error.message === 'BUSINESS_REQUIRED') {
      return NextResponse.json(
        { error: 'Щоб розмістити від бізнесу, спочатку опублікуйте бізнес-профіль.' },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: 'Не вдалося створити оголошення' }, { status: 500 });
  }
}

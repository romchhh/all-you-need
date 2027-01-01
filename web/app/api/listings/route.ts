import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { countCatalog, createListingForUser, listCatalog, listPublicCardsByIds } from '@/lib/listings';
import { persistListingImageParts } from '@/lib/listing-images-server';
import { parseListingWriteRequest } from '@/lib/listing-form-body';
import { submitWebListingToModeration } from '@/lib/moderation/submit-to-moderation';
import { getRequestCity } from '@/lib/request-city';
import { getRequestLang } from '@/lib/request-lang';
import { hydrateFavoriteFlags } from '@/lib/hydrate-favorites';
import { listingContactError, userHasListingContact } from '@/lib/seller-contact';
import { apiError } from '@/lib/api-errors';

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
  let lang = 'uk';
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    lang = await getRequestLang();

    const body = await parseListingWriteRequest(request);
    const title = body.title;
    const description = body.description;
    const location = body.location;
    const category = body.category;
    const isFree = body.isFree;
    const isNegotiable = body.isNegotiable;
    const price = body.price;

    if (!title || title.length < 3) {
      return NextResponse.json(
        { error: apiError(lang, 'Назва занадто коротка', 'Название слишком короткое') },
        { status: 400 },
      );
    }
    if (!description || description.length < 10) {
      return NextResponse.json(
        { error: apiError(lang, 'Опис занадто короткий', 'Описание слишком короткое') },
        { status: 400 },
      );
    }
    if (!location || !category) {
      return NextResponse.json(
        { error: apiError(lang, 'Заповніть обовʼязкові поля', 'Заполните обязательные поля') },
        { status: 400 },
      );
    }
    if (!isFree && !isNegotiable && !price) {
      return NextResponse.json(
        { error: apiError(lang, 'Вкажіть ціну', 'Укажите цену') },
        { status: 400 },
      );
    }
    if (body.imageParts.length === 0 && category !== 'services_work') {
      return NextResponse.json(
        { error: apiError(lang, 'Додайте хоча б одне фото', 'Добавьте хотя бы одно фото') },
        { status: 400 },
      );
    }
    const profileType = body.profileType === 'business' ? 'business' : 'personal';
    if (!(await userHasListingContact(userId, profileType))) {
      return NextResponse.json(
        { error: listingContactError(lang), needsContact: true },
        { status: 400 },
      );
    }

    const images = await persistListingImageParts(userId, body.imageParts);
    if (images.length === 0 && category !== 'services_work') {
      return NextResponse.json({ error: 'Не вдалося зберегти фото' }, { status: 400 });
    }

    const listing = await createListingForUser(userId, {
      title,
      description,
      price,
      currency: body.currency || 'EUR',
      isFree,
      category,
      subcategory: body.subcategory || undefined,
      location,
      condition: body.condition || undefined,
      autoRenew: body.autoRenew,
      profileType,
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
          error: apiError(lang, 'Немає доступних оголошень. Купіть пакет.', 'Нет доступных объявлений. Купите пакет.'),
          needsPackage: true,
        },
        { status: 402 },
      );
    }
    if (error instanceof Error && error.message === 'BUSINESS_REQUIRED') {
      return NextResponse.json(
        {
          error: apiError(
            lang,
            'Щоб розмістити від бізнесу, профіль має бути схвалений і опублікований.',
            'Чтобы разместить от бизнеса, профиль должен быть одобрен и опубликован.',
          ),
        },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося створити оголошення', 'Не удалось создать объявление') },
      { status: 500 },
    );
  }
}

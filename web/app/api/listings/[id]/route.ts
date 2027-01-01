import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { updateListingForUser } from '@/lib/listings';
import { persistListingImageParts } from '@/lib/listing-images-server';
import { parseListingWriteRequest } from '@/lib/listing-form-body';
import { prisma } from '@/lib/prisma';
import { submitWebListingToModeration } from '@/lib/moderation/submit-to-moderation';
import { listingContactError, userHasListingContact } from '@/lib/seller-contact';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';
import { ensureShareChatTables } from '@/lib/ensure-runtime-tables';

type Ctx = { params: Promise<{ id: string }> | { id: string } };

export async function PUT(request: NextRequest, context: Ctx) {
  let lang = 'uk';
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    lang = await getRequestLang();

    const p = context.params instanceof Promise ? await context.params : context.params;
    const listingId = Number(p.id);
    if (!Number.isFinite(listingId)) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    }

    const contentType = request.headers.get('content-type') || '';
    let imagesJson: string | undefined;
    let update: Parameters<typeof updateListingForUser>[2];

    if (contentType.includes('multipart/form-data')) {
      const body = await parseListingWriteRequest(request);
      if (body.hasImageField) {
        const images = await persistListingImageParts(userId, body.imageParts);
        imagesJson = JSON.stringify(images);
      }
      update = {
        title: body.title || undefined,
        description: body.description || undefined,
        price: body.isNegotiable ? 'Договір' : body.price || undefined,
        currency: body.currency || undefined,
        isFree: body.isFree,
        category: body.category || undefined,
        subcategory: body.subcategory,
        location: body.location || undefined,
        condition: body.condition,
        autoRenew: body.autoRenew,
        imagesJson,
        status: body.status,
        profileType: body.profileType,
      };
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      if (Array.isArray(body.images)) {
        const images = await persistListingImageParts(
          userId,
          body.images.map((value) => ({ kind: 'url' as const, value: String(value) })),
        );
        imagesJson = JSON.stringify(images);
      }
      const isNegotiable = !!body.isNegotiable;
      update = {
        title: body.title != null ? String(body.title) : undefined,
        description: body.description != null ? String(body.description) : undefined,
        price: isNegotiable ? 'Договір' : body.price != null ? String(body.price) : undefined,
        currency: body.currency != null ? String(body.currency) : undefined,
        isFree: body.isFree != null ? !!body.isFree : undefined,
        category: body.category != null ? String(body.category) : undefined,
        subcategory: body.subcategory !== undefined ? (body.subcategory ? String(body.subcategory) : null) : undefined,
        location: body.location != null ? String(body.location) : undefined,
        condition: body.condition !== undefined ? (body.condition ? String(body.condition) : null) : undefined,
        autoRenew: body.autoRenew != null ? !!body.autoRenew : undefined,
        imagesJson,
        status: body.status != null ? String(body.status) : undefined,
        profileType: body.profileType != null ? String(body.profileType) : undefined,
      };
    }

    const existing = await prisma.listing.findFirst({
      where: { id: listingId, userId },
      select: { profileType: true, status: true },
    });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const pendingStatusOnly =
      Boolean(update.status) &&
      update.title == null &&
      update.description == null &&
      update.price == null &&
      update.imagesJson == null &&
      update.profileType == null &&
      update.category == null &&
      update.location == null;
    if (existing.status === 'pending_moderation' && !pendingStatusOnly) {
      return NextResponse.json(
        {
          error: apiError(
            lang,
            'Оголошення на модерації не можна редагувати.',
            'Объявление на модерации нельзя редактировать.',
          ),
        },
        { status: 400 },
      );
    }
    const nextProfile =
      update.profileType === 'business' ||
      (update.profileType == null && existing.profileType === 'business')
        ? 'business'
        : 'personal';
    const statusOnly =
      Boolean(update.status) &&
      update.title == null &&
      update.description == null &&
      update.price == null &&
      update.imagesJson == null &&
      update.profileType == null &&
      update.category == null &&
      update.location == null;
    const closing = update.status === 'sold' || update.status === 'deactivated' || update.status === 'hidden';
    if (!(statusOnly && closing) && !(await userHasListingContact(userId, nextProfile))) {
      return NextResponse.json({ error: listingContactError(lang), needsContact: true }, { status: 400 });
    }

    const updated = await updateListingForUser(userId, listingId, update);

    if (!updated) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (updated.status === 'pending_moderation') {
      void submitWebListingToModeration(updated.id, true).catch((err) => {
        console.error('[PUT /api/listings/:id] moderation notify failed', err);
      });
    }

    return NextResponse.json({ ok: true, id: updated.id, title: updated.title });
  } catch (error) {
    console.error('[PUT /api/listings/:id]', error);
    if (error instanceof Error && error.message === 'BUSINESS_REQUIRED') {
      return NextResponse.json(
        {
          error: apiError(
            lang,
            'Щоб перенести в бізнес, профіль має бути схвалений і опублікований.',
            'Чтобы перенести в бизнес, профиль должен быть одобрен и опубликован.',
          ),
        },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося оновити оголошення', 'Не удалось обновить объявление') },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: Ctx) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const p = context.params instanceof Promise ? await context.params : context.params;
    const listingId = Number(p.id);
    const existing = await prisma.listing.findFirst({
      where: { id: listingId, userId },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    await prisma.review.updateMany({
      where: { listingId },
      data: { listingId: null },
    });
    await prisma.promotionPurchase.updateMany({
      where: { listingId },
      data: { listingId: null },
    });
    await ensureShareChatTables();
    await prisma.shareDistributionLog.deleteMany({ where: { listingId } });
    await prisma.listing.delete({ where: { id: listingId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[DELETE /api/listings/:id]', error);
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 });
  }
}

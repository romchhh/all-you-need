import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { updateListingForUser } from '@/lib/listings';
import { persistListingImages } from '@/lib/listing-images-server';
import { prisma } from '@/lib/prisma';
import { submitWebListingToModeration } from '@/lib/moderation/submit-to-moderation';

type Ctx = { params: Promise<{ id: string }> | { id: string } };

export async function PUT(request: NextRequest, context: Ctx) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const p = context.params instanceof Promise ? await context.params : context.params;
    const listingId = Number(p.id);
    if (!Number.isFinite(listingId)) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    }

    const body = await request.json();
    let imagesJson: string | undefined;
    if (Array.isArray(body.images)) {
      const images = await persistListingImages(userId, body.images.map(String));
      imagesJson = JSON.stringify(images);
    }

    const isNegotiable = !!body.isNegotiable;
    const updated = await updateListingForUser(userId, listingId, {
      title: body.title != null ? String(body.title) : undefined,
      description: body.description != null ? String(body.description) : undefined,
      price: isNegotiable ? 'Договір' : body.price != null ? String(body.price) : undefined,
      currency: body.currency != null ? String(body.currency) : undefined,
      isFree: body.isFree != null ? !!body.isFree : undefined,
      category: body.category != null ? String(body.category) : undefined,
      subcategory: body.subcategory !== undefined ? body.subcategory || null : undefined,
      location: body.location != null ? String(body.location) : undefined,
      condition: body.condition !== undefined ? body.condition || null : undefined,
      autoRenew: body.autoRenew != null ? !!body.autoRenew : undefined,
      imagesJson,
      status: body.status != null ? String(body.status) : undefined,
      profileType: body.profileType != null ? String(body.profileType) : undefined,
    });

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
        { error: 'Щоб перенести в бізнес, спочатку опублікуйте бізнес-профіль.' },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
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
    await prisma.listing.delete({ where: { id: listingId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[DELETE /api/listings/:id]', error);
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 });
  }
}

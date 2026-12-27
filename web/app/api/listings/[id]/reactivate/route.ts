import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { deductListingPackageForUser, refundListingPackageSlot, userHasPublishedBusiness } from '@/lib/listings';
import { submitWebListingToModeration } from '@/lib/moderation/submit-to-moderation';
import { listingContactError, userHasListingContact } from '@/lib/seller-contact';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';

const REACTIVATABLE = new Set(['deactivated', 'hidden', 'sold', 'expired', 'rejected']);

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const listingId = Number((await params).id);
    if (!Number.isFinite(listingId)) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    }

    const listing = await prisma.listing.findFirst({
      where: { id: listingId, userId },
      select: { id: true, status: true, profileType: true },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const lang = await getRequestLang();
    const canUseBusiness = await userHasPublishedBusiness(userId);
    const nextProfileType =
      listing.profileType === 'business' && canUseBusiness ? 'business' : 'personal';
    if (!(await userHasListingContact(userId, nextProfileType))) {
      return NextResponse.json({ error: listingContactError(lang), needsContact: true }, { status: 400 });
    }
    if (!REACTIVATABLE.has(listing.status)) {
      return NextResponse.json(
        {
          error: apiError(
            lang,
            'Це оголошення зараз не можна відновити.',
            'Это объявление сейчас нельзя восстановить.',
          ),
        },
        { status: 400 },
      );
    }

    const consumed = await deductListingPackageForUser(userId);
    if (!consumed) {
      return NextResponse.json(
        {
          error: apiError(
            lang,
            'Немає доступних публікацій. Купіть пакет оголошень.',
            'Нет доступных публикаций. Купите пакет объявлений.',
          ),
          needsPackage: true,
        },
        { status: 402 },
      );
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);
    const now = new Date();

    try {
      await prisma.listing.update({
        where: { id: listingId },
        data: {
          status: 'pending_moderation',
          moderationStatus: 'pending',
          rejectionReason: null,
          expiresAt,
          createdAt: now,
          updatedAt: now,
          profileType: nextProfileType,
        },
      });
    } catch (error) {
      await refundListingPackageSlot(userId, consumed).catch(() => {});
      throw error;
    }

    void submitWebListingToModeration(listingId, true).catch((err) => {
      console.error('[reactivate] moderation failed', err);
    });

    return NextResponse.json({
      success: true,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error('[POST /api/listings/[id]/reactivate]', error);
    const lang = await getRequestLang().catch(() => 'uk');
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося відновити оголошення', 'Не удалось восстановить объявление') },
      { status: 500 },
    );
  }
}

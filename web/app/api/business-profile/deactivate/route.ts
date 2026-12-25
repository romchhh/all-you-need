import { NextRequest, NextResponse } from 'next/server';
import { ensurePricingSourceColumn, prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';

async function lockedListingIds(userId: number): Promise<Set<number>> {
  await ensurePricingSourceColumn();
  const now = new Date();
  const rows = await prisma.promotionPurchase.findMany({
    where: {
      userId,
      listingId: { not: null },
      pricingSource: { in: ['business_discount', 'business_credit'] },
      status: { in: ['active', 'paid', 'completed'] },
      endsAt: { gt: now },
    },
    select: { listingId: true },
  });
  return new Set(rows.map((row) => row.listingId).filter((id): id is number => !!id));
}

export async function GET() {
  const lang = await getRequestLang();
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const [listings, locked] = await Promise.all([
      prisma.listing.findMany({
        where: { userId, profileType: 'business' },
        select: { id: true, title: true, status: true },
        orderBy: { id: 'desc' },
        take: 200,
      }),
      lockedListingIds(userId),
    ]);
    return NextResponse.json({
      listings: listings.map((row) => ({
        id: row.id,
        title: row.title,
        status: row.status,
        locked: locked.has(row.id),
      })),
    });
  } catch (error) {
    console.error('[GET /api/business-profile/deactivate]', error);
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося завантажити оголошення', 'Не удалось загрузить объявления') },
      { status: 500 },
    );
  }
}

/** Pause business profile and optionally move unlocked listings back to personal. */
export async function POST(request: NextRequest) {
  const lang = await getRequestLang();
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const profile = await prisma.businessProfile.findUnique({
      where: { userId },
      select: { id: true, subscriptionStatus: true },
    });
    if (!profile) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (profile.subscriptionStatus === 'draft') {
      return NextResponse.json(
        { error: apiError(lang, 'Чернетку не потрібно деактивувати', 'Черновик не нужно деактивировать') },
        { status: 400 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as { moveListingIds?: unknown };
    const requested = Array.isArray(body.moveListingIds)
      ? body.moveListingIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0)
      : null;

    const [businessListings, locked] = await Promise.all([
      prisma.listing.findMany({
        where: { userId, profileType: 'business' },
        select: { id: true },
      }),
      lockedListingIds(userId),
    ]);
    const businessIds = new Set(businessListings.map((row) => row.id));
    const moveIds =
      requested == null
        ? businessListings.map((row) => row.id).filter((id) => !locked.has(id))
        : requested.filter((id) => businessIds.has(id) && !locked.has(id));

    const now = new Date();
    if (moveIds.length > 0) {
      await prisma.listing.updateMany({
        where: { userId, id: { in: moveIds }, profileType: 'business' },
        data: { profileType: 'personal', updatedAt: now },
      });
    }
    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: {
        isPublished: false,
        updatedAt: now,
      },
    });

    return NextResponse.json({
      ok: true,
      movedToPersonal: moveIds,
      lockedListingIds: [...locked],
    });
  } catch (error) {
    console.error('[POST /api/business-profile/deactivate]', error);
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося деактивувати бізнес', 'Не удалось деактивировать бизнес') },
      { status: 500 },
    );
  }
}

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';

/** Mini App parity: hide storefront, expire plan, move listings back to personal. */
export async function POST() {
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

    const now = new Date();
    await prisma.listing.updateMany({
      where: { userId, profileType: 'business' },
      data: { profileType: 'personal', updatedAt: now },
    });
    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: {
        subscriptionStatus: 'expired',
        isPublished: false,
        highlightCreditsRemaining: 0,
        topCreditsRemaining: 0,
        updatedAt: now,
      },
    });
    await prisma.businessSubscriptionPurchase.updateMany({
      where: { businessProfileId: profile.id, status: 'active' },
      data: { status: 'expired' },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/business-profile/deactivate]', error);
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося деактивувати бізнес', 'Не удалось деактивировать бизнес') },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { applyManualBusinessListings } from '@/lib/listings';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';

export async function POST(request: NextRequest) {
  const lang = await getRequestLang();
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const published = body.published === true;
    const profile = await prisma.businessProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        logo: true,
        subscriptionStatus: true,
        subscriptionEndsAt: true,
      },
    });
    if (!profile) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (published) {
      if (profile.subscriptionStatus === 'draft' || !profile.subscriptionStatus) {
        return NextResponse.json(
          {
            error: apiError(
              lang,
              'Спочатку активуйте тариф Business.',
              'Сначала активируйте тариф Business.',
            ),
          },
          { status: 400 },
        );
      }
      if (!profile.logo) {
        return NextResponse.json(
          { error: apiError(lang, 'Додайте логотип перед публікацією', 'Добавьте логотип перед публикацией') },
          { status: 400 },
        );
      }
      if (
        profile.subscriptionStatus === 'expired' ||
        (profile.subscriptionEndsAt != null && profile.subscriptionEndsAt.getTime() <= Date.now())
      ) {
        return NextResponse.json(
          {
            error: apiError(
              lang,
              'Підписка закінчилась. Поновіть тариф, щоб опублікувати профіль.',
              'Подписка закончилась. Продлите тариф, чтобы опубликовать профиль.',
            ),
          },
          { status: 400 },
        );
      }
    }

    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: { isPublished: published, updatedAt: new Date() },
    });
    if (published) {
      await applyManualBusinessListings(userId);
    }
    return NextResponse.json({ ok: true, published });
  } catch (error) {
    console.error('[POST /api/business-profile/visibility]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

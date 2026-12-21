import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { findUserByTelegramId } from '@/utils/userHelpers';
import { EMPTY_BUSINESS_PROFILE_STATS } from '@/lib/businessProfileConstants';
import {
  expireBusinessProfileIfNeeded,
  getBusinessProfileStatsForUserId,
  isBusinessProfileActive,
} from '@/lib/businessProfileHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const telegramId = request.nextUrl.searchParams.get('telegramId');
    if (!telegramId) {
      return NextResponse.json({ error: 'telegramId is required' }, { status: 400 });
    }

    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    await expireBusinessProfileIfNeeded(user.id);
    const profile = await prisma.businessProfile.findUnique({ where: { userId: user.id } });
    if (!profile) {
      return NextResponse.json({ error: 'Business profile not found' }, { status: 404 });
    }

    // Always return listing tab counts for the owner cabinet — even for draft/inactive
    // subscription. Zeroing here made «На перевірці» show 0 while listings still loaded.
    const stats = await getBusinessProfileStatsForUserId(user.id);
    if (!stats) {
      return NextResponse.json(EMPTY_BUSINESS_PROFILE_STATS);
    }
    if (!isBusinessProfileActive(profile)) {
      return NextResponse.json({
        ...EMPTY_BUSINESS_PROFILE_STATS,
        activeListings: stats.activeListings,
        totalListings: stats.totalListings,
        pendingListings: stats.pendingListings,
        inactiveListings: stats.inactiveListings,
        favoritesTotal: stats.favoritesTotal,
        followersCount: stats.followersCount,
      });
    }
    return NextResponse.json(stats);
  } catch (error) {
    console.error('[BusinessProfile stats GET]', error);
    return NextResponse.json(EMPTY_BUSINESS_PROFILE_STATS);
  }
}

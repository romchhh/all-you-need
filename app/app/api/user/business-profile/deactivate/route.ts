import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { findUserByTelegramId } from '@/utils/userHelpers';
import {
  deactivateBusinessProfile,
  pauseBusinessProfile,
  republishBusinessProfile,
} from '@/lib/businessProfileHelpers';
import { getLockedListingIdSet } from '@/lib/business/businessPersonalRules';
import {
  parseListingDisplayConfig,
  serializeListingDisplayConfig,
} from '@/lib/businessProfileSettings';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const telegramId = String(body.telegramId || '');
    const hard = body.hard === true;
    const republish = body.republish === true;
    if (!telegramId) {
      return NextResponse.json({ error: 'telegramId is required' }, { status: 400 });
    }

    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const profile = await prisma.businessProfile.findUnique({ where: { userId: user.id } });
    if (!profile) {
      return NextResponse.json({ error: 'Business profile not found' }, { status: 404 });
    }

    if (republish) {
      const moderationStatus = await republishBusinessProfile(user.id, profile.id);
      return NextResponse.json({ success: true, republished: true, moderationStatus });
    }

    if (hard) {
      await deactivateBusinessProfile(user.id, profile.id);
      return NextResponse.json({ success: true });
    }

    const moveRaw = Array.isArray(body.moveListingIds) ? body.moveListingIds : [];
    const moveListingIds = moveRaw
      .map((id: unknown) => parseInt(String(id), 10))
      .filter((id: number) => Number.isFinite(id) && id > 0);

    const result = await pauseBusinessProfile(user.id, profile.id, {
      moveListingIdsToPersonal: moveListingIds,
    });

    // Оновлюємо linkedListingIds: прибираємо перенесені, лишаємо locked + не обрані
    const config = parseListingDisplayConfig(profile.linkedListingIds);
    if (config.mode === 'manual') {
      const kept = config.ids.filter((id) => !result.movedToPersonal.includes(id));
      const nextIds = Array.from(new Set([...kept, ...result.forcedLockedIds]));
      await prisma.businessProfile.update({
        where: { id: profile.id },
        data: {
          linkedListingIds: serializeListingDisplayConfig('manual', nextIds),
          updatedAt: new Date(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      movedToPersonal: result.movedToPersonal,
      forcedLockedIds: result.forcedLockedIds,
    });
  } catch (error) {
    console.error('[BusinessProfile deactivate POST]', error);
    return NextResponse.json({ error: 'Failed to deactivate business profile' }, { status: 500 });
  }
}

/** Locked listing ids для UI (активне business-промо). */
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

    const rows = (await prisma.$queryRawUnsafe(
      `SELECT id FROM Listing
       WHERE userId = ? AND COALESCE(profileType, 'personal') = 'business'`,
      user.id
    )) as Array<{ id: unknown }>;

    const ids = rows
      .map((row) => Number(row.id))
      .filter((id) => Number.isFinite(id) && id > 0);
    const locked = await getLockedListingIdSet(ids);

    return NextResponse.json({
      lockedListingIds: Array.from(locked),
    });
  } catch (error) {
    console.error('[BusinessProfile deactivate GET locks]', error);
    return NextResponse.json({ error: 'Failed to load locks' }, { status: 500 });
  }
}

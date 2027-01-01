import { NextResponse } from 'next/server';
import { prisma, ensureListingApiRawColumns } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/utils/adminAuth';
import { USER_LISTING_SQL } from '@/lib/admin/listingOrigin';

export async function GET() {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureListingApiRawColumns();

    let rows: Array<{ marketplace: number; web: number; miniApp: number }>;
    try {
      rows = (await prisma.$queryRawUnsafe(
        `SELECT
           COUNT(*) FILTER (
             WHERE l."moderationStatus" = 'pending' OR l.status = 'pending_moderation'
           )::int AS marketplace,
           COUNT(*) FILTER (
             WHERE (l."moderationStatus" = 'pending' OR l.status = 'pending_moderation')
               AND COALESCE(l."createdVia", 'mini_app') = 'web'
           )::int AS web,
           COUNT(*) FILTER (
             WHERE (l."moderationStatus" = 'pending' OR l.status = 'pending_moderation')
               AND COALESCE(l."createdVia", 'mini_app') = 'mini_app'
           )::int AS "miniApp"
         FROM "Listing" l
         WHERE ${USER_LISTING_SQL}`,
      )) as Array<{ marketplace: number; web: number; miniApp: number }>;
    } catch {
      try {
        rows = (await prisma.$queryRawUnsafe(
          `SELECT
             COUNT(*) FILTER (
               WHERE "moderationStatus" = 'pending' OR status = 'pending_moderation'
             )::int AS marketplace,
             0::int AS web,
             COUNT(*) FILTER (
               WHERE "moderationStatus" = 'pending' OR status = 'pending_moderation'
             )::int AS "miniApp"
           FROM "Listing"`,
        )) as Array<{ marketplace: number; web: number; miniApp: number }>;
      } catch {
        rows = [{ marketplace: 0, web: 0, miniApp: 0 }];
      }
    }

    const channelRows = (await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count FROM "TelegramListing"
       WHERE "moderationStatus" = 'pending' OR status = 'pending_moderation'`,
    )) as Array<{ count: number }>;

    const marketplace = Number(rows[0]?.marketplace || 0);
    const web = Number(rows[0]?.web || 0);
    const miniApp = Number(rows[0]?.miniApp || 0);
    const channel = Number(channelRows[0]?.count || 0);

    let businesses = 0;
    try {
      const { ensureBusinessModerationColumns } = await import('@/lib/business/businessModeration');
      await ensureBusinessModerationColumns();
      const businessRows = (await prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS count FROM "BusinessProfile" WHERE "moderationStatus" = 'pending'`,
      )) as Array<{ count: number }>;
      businesses = Number(businessRows[0]?.count || 0);
    } catch {
      businesses = 0;
    }

    return NextResponse.json({
      marketplace,
      web,
      miniApp,
      channel,
      businesses,
      total: marketplace + channel + businesses,
    });
  } catch (error) {
    console.error('[admin/moderation/summary]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

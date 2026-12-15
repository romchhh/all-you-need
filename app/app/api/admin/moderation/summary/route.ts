import { NextResponse } from 'next/server';
import { prisma, ensureListingApiRawColumns } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/utils/adminAuth';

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
             WHERE "moderationStatus" = 'pending' OR status = 'pending_moderation'
           )::int AS marketplace,
           COUNT(*) FILTER (
             WHERE ("moderationStatus" = 'pending' OR status = 'pending_moderation')
               AND COALESCE("createdVia", 'mini_app') = 'web'
           )::int AS web,
           COUNT(*) FILTER (
             WHERE ("moderationStatus" = 'pending' OR status = 'pending_moderation')
               AND COALESCE("createdVia", 'mini_app') = 'mini_app'
           )::int AS "miniApp"
         FROM "Listing"`,
      )) as Array<{ marketplace: number; web: number; miniApp: number }>;
    } catch {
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
    }

    const channelRows = (await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count FROM "TelegramListing"
       WHERE "moderationStatus" = 'pending' OR status = 'pending_moderation'`,
    )) as Array<{ count: number }>;

    const marketplace = Number(rows[0]?.marketplace || 0);
    const web = Number(rows[0]?.web || 0);
    const miniApp = Number(rows[0]?.miniApp || 0);
    const channel = Number(channelRows[0]?.count || 0);

    return NextResponse.json({
      marketplace,
      web,
      miniApp,
      channel,
      total: marketplace + channel,
    });
  } catch (error) {
    console.error('[admin/moderation/summary]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma, ensureListingApiRawColumns } from '@/lib/prisma';
import { sendListingExpiringWarning } from '@/lib/telegram/telegramNotifications';
import { addDays } from '@/utils/dateHelpers';
import {
  sqlDatetimeLte,
  sqlListingAutoRenewDisabled,
  sqlListingProfileTypeSelect,
} from '@/lib/dbSql';

// Цей API endpoint викликається cron job'ом для попередження про закінчення оголошень
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET || 'your-secret-key';

    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureListingApiRawColumns();

    const threeDaysStr = addDays(new Date(), 3).toISOString();
    const fourDaysStr = addDays(new Date(), 4).toISOString();

    // Вікно ~3 дні: cron зазвичай раз на добу, щоб не слати повторно щодня.
    const expiringListings = (await prisma.$queryRawUnsafe(
      `SELECT l.id, l.title, l.userId, l.expiresAt,
              ${sqlListingProfileTypeSelect('l')},
              bp.businessName as businessName,
              CAST(u.telegramId AS TEXT) as telegramId
       FROM Listing l
       JOIN User u ON l.userId = u.id
       LEFT JOIN BusinessProfile bp ON bp.userId = l.userId
       WHERE l.status = 'active'
         AND l.expiresAt IS NOT NULL
         AND ${sqlDatetimeLte('l.expiresAt', '?')}
         AND NOT (${sqlDatetimeLte('l.expiresAt', '?')})
         AND ${sqlListingAutoRenewDisabled('l')}`,
      fourDaysStr,
      threeDaysStr
    )) as Array<{
      id: number;
      title: string;
      userId: number;
      expiresAt: string;
      profileType: string;
      businessName: string | null;
      telegramId: string | number | bigint;
    }>;

    if (expiringListings.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No expiring listings found',
        notified: 0,
      });
    }

    const notificationPromises = expiringListings.map(async (listing) => {
      try {
        await sendListingExpiringWarning(
          String(listing.telegramId),
          listing.title,
          listing.id,
          {
            profileType:
              listing.profileType ||
              (listing as { profiletype?: string }).profiletype,
            businessName:
              listing.businessName ||
              (listing as { businessname?: string | null }).businessname,
          }
        );

        return { success: true, listingId: listing.id };
      } catch (error) {
        console.error(`Error notifying user for listing ${listing.id}:`, error);
        return { success: false, listingId: listing.id };
      }
    });

    const results = await Promise.allSettled(notificationPromises);
    const notified = results.filter((r) => r.status === 'fulfilled' && r.value.success).length;

    console.log(`Sent expiring warnings for ${notified}/${expiringListings.length} listings`);

    return NextResponse.json({
      success: true,
      message: `Sent warnings for ${notified} expiring listings`,
      notified,
      total: expiringListings.length,
    });
  } catch (error) {
    console.error('Error sending expiring warnings:', error);
    return NextResponse.json({ error: 'Failed to send warnings' }, { status: 500 });
  }
}

export async function GET() {
  try {
    await ensureListingApiRawColumns();
    const threeDaysStr = addDays(new Date(), 3).toISOString();
    const fourDaysStr = addDays(new Date(), 4).toISOString();

    const expiringListings = (await prisma.$queryRawUnsafe(
      `SELECT l.id, l.title, l.expiresAt
       FROM Listing l
       WHERE l.status = 'active'
         AND l.expiresAt IS NOT NULL
         AND ${sqlDatetimeLte('l.expiresAt', '?')}
         AND NOT (${sqlDatetimeLte('l.expiresAt', '?')})
         AND ${sqlListingAutoRenewDisabled('l')}`,
      fourDaysStr,
      threeDaysStr
    )) as Array<{ id: number; title: string; expiresAt: string }>;

    return NextResponse.json({
      expiringCount: expiringListings.length,
      listings: expiringListings,
    });
  } catch (error) {
    console.error('Error checking expiring listings:', error);
    return NextResponse.json({ error: 'Failed to check expiring listings' }, { status: 500 });
  }
}

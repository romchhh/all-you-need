import { NextResponse } from 'next/server';
import { ensurePricingSourceColumn, prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensurePricingSourceColumn();
    const [transactions, packages, promotions] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 40,
        select: {
          id: true,
          type: true,
          amount: true,
          currency: true,
          status: true,
          description: true,
          paymentMethod: true,
          createdAt: true,
        },
      }),
      prisma.listingPackagePurchase.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          packageType: true,
          listingsCount: true,
          price: true,
          status: true,
          paymentMethod: true,
          createdAt: true,
          paidAt: true,
        },
      }),
      prisma.promotionPurchase.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          listingId: true,
          promotionType: true,
          price: true,
          status: true,
          paymentMethod: true,
          createdAt: true,
          endsAt: true,
        },
      }),
    ]);

    return NextResponse.json({ transactions, packages, promotions });
  } catch (error) {
    console.error('[wallet-history]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

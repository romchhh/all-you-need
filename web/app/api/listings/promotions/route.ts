import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import {
  PROMOTION_PRICES,
  isValidPromotionType,
  type PromotionType,
} from '@/lib/payments/paymentConstants';
import {
  processPromotionPurchaseFromBalance,
  createPromotionPurchaseRecord,
} from '@/lib/payments/paymentHelpers';
import { createMonobankInvoiceForUser } from '@/lib/payments/monobank';

export async function GET() {
  return NextResponse.json({ promotions: PROMOTION_PRICES });
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const listingId = Number(body.listingId);
    const promotionType = String(body.promotionType || '');
    const paymentMethod = String(body.paymentMethod || '');
    const lang = body.lang === 'ru' ? 'ru' : 'uk';

    if (!listingId || !isValidPromotionType(promotionType) || !paymentMethod) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const listing = await prisma.listing.findFirst({
      where: { id: listingId, userId },
      select: { id: true },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const promo = PROMOTION_PRICES[promotionType as PromotionType];

    if (paymentMethod === 'balance') {
      try {
        const result = await processPromotionPurchaseFromBalance(
          userId,
          Number(user.balance || 0),
          promotionType as PromotionType,
          listingId,
        );
        return NextResponse.json({
          success: true,
          newBalance: result.newBalance,
          promotionEnds: result.promotionEnds.toISOString(),
        });
      } catch (error) {
        if (error instanceof Error && error.message === 'Insufficient balance') {
          return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
        }
        throw error;
      }
    }

    if (paymentMethod === 'direct') {
      const invoice = await createMonobankInvoiceForUser({
        userId,
        amount: promo.price,
        type: 'promotion',
        promotionType,
        listingId,
        description: `Реклама: ${promotionType}`,
        lang,
      });
      await createPromotionPurchaseRecord(
        userId,
        promotionType as PromotionType,
        'direct',
        listingId,
        'pending',
        invoice.invoiceId,
      );
      return NextResponse.json({
        success: true,
        paymentRequired: true,
        invoiceId: invoice.invoiceId,
        pageUrl: invoice.pageUrl,
        amount: promo.price,
      });
    }

    return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
  } catch (error) {
    console.error('[POST /api/listings/promotions]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed' },
      { status: 500 },
    );
  }
}

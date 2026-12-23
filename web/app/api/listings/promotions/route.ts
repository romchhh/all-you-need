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
  applyPromotionPurchaseToListing,
} from '@/lib/payments/paymentHelpers';
import { createMonobankInvoiceForUser } from '@/lib/payments/monobank';
import {
  resolveBusinessPromotionPricing,
  consumeBusinessPromotionCredit,
  getBusinessPromoCredits,
} from '@/lib/business-promo';

export async function GET(request: NextRequest) {
  const userId = await requireSessionUserId();
  const listingId = Number(request.nextUrl.searchParams.get('listingId') || 0);
  let credits = null;
  let pricing: Record<string, unknown> | null = null;
  if (userId != null) {
    credits = await getBusinessPromoCredits(userId);
    if (listingId > 0) {
      pricing = {};
      for (const key of Object.keys(PROMOTION_PRICES) as PromotionType[]) {
        const resolved = await resolveBusinessPromotionPricing(userId, key, listingId);
        pricing[key] = resolved || {
          kind: 'paid',
          price: PROMOTION_PRICES[key].price,
          basePrice: PROMOTION_PRICES[key].price,
          discounted: false,
        };
      }
    }
  }
  return NextResponse.json({ promotions: PROMOTION_PRICES, credits, pricing });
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
      select: { id: true, status: true },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }
    if (listing.status !== 'active' && listing.status !== 'approved') {
      return NextResponse.json(
        { error: lang === 'ru' ? 'Продвигать можно только активное объявление' : 'Просувати можна лише активне оголошення' },
        { status: 400 },
      );
    }

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const promo = PROMOTION_PRICES[promotionType as PromotionType];
    const businessPricing = await resolveBusinessPromotionPricing(
      userId,
      promotionType as PromotionType,
      listingId,
    );

    // Free credit path
    if (businessPricing?.kind === 'credit') {
      const consumed = await consumeBusinessPromotionCredit(
        userId,
        businessPricing.creditType,
      );
      if (!consumed) {
        return NextResponse.json({ error: 'No promo credits left' }, { status: 400 });
      }
      const endsAt = new Date();
      endsAt.setDate(endsAt.getDate() + promo.duration);
      await createPromotionPurchaseRecord(
        userId,
        promotionType as PromotionType,
        'balance',
        listingId,
        'completed',
      );
      await applyPromotionPurchaseToListing(listingId, promotionType as PromotionType, endsAt);
      return NextResponse.json({
        success: true,
        usedCredit: true,
        creditType: businessPricing.creditType,
        promotionEnds: endsAt.toISOString(),
        newBalance: Number(user.balance || 0),
      });
    }

    const effectivePrice = businessPricing?.price ?? promo.price;

    if (paymentMethod === 'balance') {
      try {
        const result = await processPromotionPurchaseFromBalance(
          userId,
          Number(user.balance || 0),
          promotionType as PromotionType,
          listingId,
          { priceOverride: effectivePrice },
        );
        return NextResponse.json({
          success: true,
          newBalance: result.newBalance,
          promotionEnds: result.promotionEnds.toISOString(),
          amount: effectivePrice,
          discounted: businessPricing?.kind === 'paid' ? businessPricing.discounted : false,
        });
      } catch (error) {
        if (error instanceof Error && error.message === 'Insufficient balance') {
          return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
        }
        throw error;
      }
    }

    if (paymentMethod === 'direct') {
      if (effectivePrice <= 0) {
        return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
      }
      const invoice = await createMonobankInvoiceForUser({
        userId,
        amount: effectivePrice,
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
        amount: effectivePrice,
        discounted: businessPricing?.kind === 'paid' ? businessPricing.discounted : false,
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

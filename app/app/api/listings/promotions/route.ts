import { NextRequest, NextResponse } from 'next/server';
import { findUserByTelegramId, parseTelegramId } from '@/utils/userHelpers';
import { prisma } from '@/lib/prisma';
import {
  PROMOTION_PRICES,
  isValidPromotionType,
  processPromotionPurchaseFromBalance,
  createPromotionPurchaseRecord,
} from '@/lib/payments/paymentHelpers';
import {
  resolveBusinessPromotionPricing,
  consumeBusinessPromotionCredit,
} from '@/lib/businessProfileHelpers';
import { pricingSourceFromBusinessQuote } from '@/lib/business/businessPersonalRules';
import type { PromotionType } from '@/lib/payments/paymentConstants';
import { createMonobankInvoice } from '@/lib/monobank';
import { sqlDatetimeCompare } from '@/lib/dbSql';

// Купити рекламу для оголошення
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { telegramId: telegramIdRaw, listingId, promotionType, paymentMethod } = body;

    console.log('[Promotions API] Request body:', { telegramIdRaw, listingId, promotionType, paymentMethod });

    if (!telegramIdRaw || !promotionType || !paymentMethod) {
      console.error('[Promotions API] Missing required fields:', { telegramIdRaw, listingId, promotionType, paymentMethod });
      return NextResponse.json(
        { error: 'Missing required fields', received: { telegramIdRaw, listingId, promotionType, paymentMethod } },
        { status: 400 }
      );
    }

    // Валідація типу реклами
    if (!isValidPromotionType(promotionType)) {
      return NextResponse.json(
        { error: 'Invalid promotion type' },
        { status: 400 }
      );
    }

    const telegramId = parseTelegramId(telegramIdRaw);
    const user = await findUserByTelegramId(telegramId);

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const promotionInfo = PROMOTION_PRICES[promotionType as PromotionType];
    const parsedListingId =
      listingId != null && String(listingId).trim() !== ''
        ? parseInt(String(listingId), 10)
        : undefined;

    if (parsedListingId != null && !Number.isFinite(parsedListingId)) {
      return NextResponse.json({ error: 'Invalid listingId' }, { status: 400 });
    }

    const listingProfileType =
      body.profileType === 'business' || body.listingProfileType === 'business'
        ? ('business' as const)
        : body.profileType === 'personal' || body.listingProfileType === 'personal'
          ? ('personal' as const)
          : null;

    const businessPricingOpts = {
      listingId: parsedListingId ?? null,
      listingProfileType,
    };

    // Оплата з балансу
    if (paymentMethod === 'balance') {
      console.log('[Promotions API] Balance payment selected');

      const balance = Number(user.balance);
      if (!Number.isFinite(balance)) {
        return NextResponse.json({ error: 'Invalid balance' }, { status: 400 });
      }

      if (parsedListingId) {
        const listingRows = await prisma.$queryRawUnsafe(
          `SELECT id, userId FROM Listing WHERE id = ?`,
          parsedListingId
        ) as Array<{ id: number; userId: number }>;

        if (listingRows.length === 0) {
          return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        if (listingRows[0].userId !== user.id) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }

      let effectivePrice: number = promotionInfo.price;
      let usedBusinessCredit = false;
      let pricingSource = pricingSourceFromBusinessQuote(null);

      if (promotionType === 'highlighted' || promotionType === 'top_category' || promotionType === 'vip') {
        const businessPricing = await resolveBusinessPromotionPricing(
          user.id,
          promotionType as 'highlighted' | 'top_category' | 'vip',
          businessPricingOpts
        );
        if (businessPricing?.kind === 'credit' && parsedListingId) {
          const consumed = await consumeBusinessPromotionCredit(user.id, businessPricing.creditType);
          if (consumed) {
            effectivePrice = 0;
            usedBusinessCredit = true;
            pricingSource = pricingSourceFromBusinessQuote('credit');
          }
        } else if (businessPricing?.kind === 'paid') {
          effectivePrice = businessPricing.price;
          pricingSource = pricingSourceFromBusinessQuote(
            'paid',
            Boolean(businessPricing.discounted)
          );
        }
      }

      if (!usedBusinessCredit && effectivePrice > 0 && (!Number.isFinite(balance) || balance < effectivePrice)) {
        console.error('[Promotions API] Insufficient balance:', { balance: user.balance, price: effectivePrice });
        return NextResponse.json(
          {
            error: 'Insufficient balance',
            balance,
            required: effectivePrice,
          },
          { status: 400 }
        );
      }

      // Списуємо з балансу
      try {
        const result = await processPromotionPurchaseFromBalance(
          user.id,
          balance,
          promotionType as PromotionType,
          parsedListingId,
          effectivePrice,
          pricingSource
        );

        console.log('[Promotions API] Balance payment successful');

        return NextResponse.json({
          success: true,
          message: 'Promotion purchased successfully',
          balance: result.newBalance,
        });
      } catch (error) {
        console.error('[Promotions API] Failed to process balance payment:', error);
        const message = error instanceof Error ? error.message : 'Failed to process payment';
        const status = message === 'Insufficient balance' ? 400 : 500;
        return NextResponse.json({ error: message }, { status });
      }
    }

    // Пряма оплата через Monobank
    if (paymentMethod === 'direct') {
      console.log('[Promotions API] Direct payment selected - creating invoice directly');

      // Мапа назв промо
      const promotionNames: Record<string, string> = {
        'highlighted': 'Виділення',
        'top_category': 'ТОП категорії',
        'vip': 'VIP розміщення',
      };
      const promotionName = promotionNames[promotionType] || promotionType;

      let directAmount: number = promotionInfo.price;
      let directPricingSource = pricingSourceFromBusinessQuote(null);
      if (promotionType === 'highlighted' || promotionType === 'top_category' || promotionType === 'vip') {
        const businessPricing = await resolveBusinessPromotionPricing(
          user.id,
          promotionType as 'highlighted' | 'top_category' | 'vip',
          businessPricingOpts
        );
        if (businessPricing?.kind === 'paid') {
          directAmount = businessPricing.price;
          directPricingSource = pricingSourceFromBusinessQuote(
            'paid',
            Boolean(businessPricing.discounted)
          );
        } else if (businessPricing?.kind === 'credit') {
          directAmount = 0;
          directPricingSource = pricingSourceFromBusinessQuote('credit');
        }
      }

      try {
        const invoiceData = await createMonobankInvoice({
          telegramId: telegramIdRaw,
          amount: directAmount,
          type: 'promotion',
          promotionType,
          listingId: parsedListingId,
          description: `Реклама оголошення: ${promotionName}`,
        });

        console.log('[Promotions API] Invoice created successfully:', invoiceData);

        const { invoiceId, pageUrl } = invoiceData;

        // Зберігаємо запис про очікування оплати з invoiceId
        console.log('[Promotions API] Saving promotion purchase record');
        await createPromotionPurchaseRecord(
          user.id,
          promotionType as PromotionType,
          'direct',
          parsedListingId,
          'pending',
          invoiceId,
          {
            price: directAmount,
            pricingSource: directPricingSource,
          }
        );

        // Не змінюємо статус оголошення - залишаємо як є
        // Після підтвердження оплати через webhook статус буде змінений на pending_moderation
        console.log('[Promotions API] Invoice created, waiting for payment confirmation via webhook');

        console.log('[Promotions API] Returning success response with pageUrl:', pageUrl);

        return NextResponse.json({
          success: true,
          paymentRequired: true,
          invoiceId,
          amount: directAmount,
          pageUrl,
        });
      } catch (error) {
        console.error('[Promotions API] Failed to create invoice:', error);
        return NextResponse.json(
          { error: error instanceof Error ? error.message : 'Failed to create invoice' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Invalid payment method' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error purchasing promotion:', error);
    return NextResponse.json(
      { error: 'Failed to purchase promotion' },
      { status: 500 }
    );
  }
}

// Отримати доступні типи реклами або активні реклами для оголошення
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const listingId = searchParams.get('listingId');
    const telegramIdRaw = searchParams.get('telegramId');
    const promotionTypeRaw = searchParams.get('promotionType');
    const wantsQuote = searchParams.get('quote') === '1';

    if (wantsQuote && telegramIdRaw && promotionTypeRaw && isValidPromotionType(promotionTypeRaw)) {
      const telegramId = parseTelegramId(telegramIdRaw);
      const user = await findUserByTelegramId(telegramId);
      if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }
      const quoteListingIdRaw = searchParams.get('listingId');
      const quoteListingId =
        quoteListingIdRaw != null && String(quoteListingIdRaw).trim() !== ''
          ? parseInt(String(quoteListingIdRaw), 10)
          : null;
      const quoteProfileRaw = searchParams.get('profileType') || searchParams.get('listingProfileType');
      const quoteProfileType =
        quoteProfileRaw === 'business'
          ? ('business' as const)
          : quoteProfileRaw === 'personal'
            ? ('personal' as const)
            : null;
      const basePrice = PROMOTION_PRICES[promotionTypeRaw as PromotionType].price;
      const businessPricing = await resolveBusinessPromotionPricing(
        user.id,
        promotionTypeRaw as 'highlighted' | 'top_category' | 'vip',
        {
          listingId: Number.isFinite(quoteListingId as number) ? quoteListingId : null,
          listingProfileType: quoteProfileType,
        }
      );
      if (!businessPricing) {
        return NextResponse.json({
          quote: {
            basePrice,
            price: basePrice,
            discounted: false,
            discountPercent: null,
            kind: 'paid' as const,
          },
        });
      }
      if (businessPricing.kind === 'credit') {
        return NextResponse.json({
          quote: {
            basePrice: businessPricing.basePrice,
            price: 0,
            discounted: false,
            discountPercent: null,
            kind: 'credit' as const,
            creditType: businessPricing.creditType,
          },
        });
      }
      return NextResponse.json({
        quote: {
          basePrice: businessPricing.basePrice,
          price: businessPricing.price,
          discounted: businessPricing.discounted,
          discountPercent: businessPricing.discountPercent,
          kind: 'paid' as const,
        },
      });
    }

    // Якщо передано listingId, повертаємо активні реклами для цього оголошення
    if (listingId) {
      const { prisma } = await import('@/lib/prisma');
      const parsedListingId = parseInt(listingId);
      
      if (isNaN(parsedListingId)) {
        return NextResponse.json(
          { error: 'Invalid listingId' },
          { status: 400 }
        );
      }
      
      // Отримуємо всі активні реклами для цього оголошення
      const activePromotions = await prisma.$queryRawUnsafe(
        `SELECT promotionType, endsAt 
         FROM PromotionPurchase 
         WHERE listingId = ? 
           AND status IN ('active', 'paid', 'completed')
           AND (endsAt IS NULL OR ${sqlDatetimeCompare('endsAt')})
         ORDER BY createdAt DESC`,
        parsedListingId
      ) as Array<{ promotionType: string; endsAt: string | null }>;
      
      // Повертаємо список активних типів реклами
      const activeTypes = activePromotions.map(p => p.promotionType);
      const latestEndsAt = activePromotions.length > 0 
        ? activePromotions[0].endsAt 
        : null;
      
      return NextResponse.json({
        activePromotions: activeTypes,
        promotionEnds: latestEndsAt,
      });
    }
    
    // Якщо listingId не передано, повертаємо доступні типи реклами
    return NextResponse.json({
      promotions: PROMOTION_PRICES,
    });
  } catch (error) {
    console.error('Error fetching promotions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch promotions' },
      { status: 500 }
    );
  }
}

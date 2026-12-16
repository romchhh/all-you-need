import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { createMonobankInvoiceForUser } from '@/lib/payments/monobank';
import {
  BUSINESS_PLANS,
  BUSINESS_SUBSCRIPTION_DAYS,
  isValidBusinessPlan,
  type BusinessPlanId,
} from '@/lib/payments/businessConstants';
import { activateWebBusinessSubscription } from '@/lib/payments/activateBusiness';

/**
 * Activate free business plan or create MonoPay invoice for Business Pro.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const planRaw = String(body.plan || 'business_pro');
    const paymentMethod = String(body.paymentMethod || 'direct');

    if (!isValidBusinessPlan(planRaw)) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
    }
    const plan = planRaw as BusinessPlanId;
    const price = BUSINESS_PLANS[plan].price;

    const profile = await prisma.businessProfile.findUnique({ where: { userId } });
    if (!profile) {
      return NextResponse.json(
        { error: 'Спочатку збережіть бізнес-профіль (назва, опис, логотип)' },
        { status: 400 },
      );
    }
    if (!profile.logo) {
      return NextResponse.json({ error: 'Додайте логотип перед оплатою' }, { status: 400 });
    }

    // Free plan — activate immediately
    if (price <= 0) {
      await prisma.businessSubscriptionPurchase.create({
        data: {
          userId,
          businessProfileId: profile.id,
          plan,
          price: 0,
          paymentMethod: 'balance',
          status: 'active',
          startsAt: new Date(),
          endsAt: null,
        },
      });
      await activateWebBusinessSubscription(userId, profile.id, plan);
      return NextResponse.json({ ok: true, activated: true, plan });
    }

    if (paymentMethod === 'balance') {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { balance: true },
      });
      const balance = Number(user?.balance ?? 0);
      if (!Number.isFinite(balance) || balance + 0.001 < price) {
        return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
      }

      const now = new Date();
      const deducted = await prisma.$executeRawUnsafe(
        `UPDATE "User" SET balance = balance - ?, "updatedAt" = ? WHERE id = ? AND balance >= ?`,
        price,
        now,
        userId,
        price,
      );
      if (!deducted) {
        return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
      }

      await prisma.$executeRawUnsafe(
        `INSERT INTO "Transaction" ("userId", type, amount, currency, status, description, "createdAt", "completedAt")
         VALUES (?, 'payment', ?, 'EUR', 'completed', ?, ?, ?)`,
        userId,
        price,
        `TradeGround Business: ${plan}`,
        now,
        now,
      );

      const endsAt = new Date(now);
      endsAt.setDate(endsAt.getDate() + BUSINESS_SUBSCRIPTION_DAYS);
      await prisma.businessSubscriptionPurchase.create({
        data: {
          userId,
          businessProfileId: profile.id,
          plan,
          price,
          paymentMethod: 'balance',
          status: 'active',
          startsAt: now,
          endsAt,
        },
      });
      await activateWebBusinessSubscription(userId, profile.id, plan);
      return NextResponse.json({ ok: true, activated: true, plan });
    }

    // MonoPay direct
    const lang = body.lang === 'ru' ? 'ru' : 'uk';
    const invoice = await createMonobankInvoiceForUser({
      userId,
      amount: price,
      type: 'business',
      description: `TradeGround Business Pro (${price} EUR)`,
      lang,
    });

    await prisma.businessSubscriptionPurchase.create({
      data: {
        userId,
        businessProfileId: profile.id,
        plan,
        price,
        paymentMethod: 'direct',
        status: 'pending',
        invoiceId: invoice.invoiceId,
        metadata: JSON.stringify({ source: 'web' }),
      },
    });

    return NextResponse.json({
      ok: true,
      invoiceId: invoice.invoiceId,
      pageUrl: invoice.pageUrl,
      amount: price,
      plan,
    });
  } catch (error) {
    console.error('[POST /api/business-profile/subscribe]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Subscribe failed' },
      { status: 500 },
    );
  }
}

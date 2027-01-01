import { NextRequest, NextResponse } from 'next/server';
import { ensureBusinessModerationColumns, prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { createMonobankInvoiceForUser, monobankUserError } from '@/lib/payments/monobank';
import {
  BUSINESS_PLANS,
  BUSINESS_SUBSCRIPTION_DAYS,
  isValidBusinessPlan,
  type BusinessPlanId,
} from '@/lib/payments/businessConstants';
import { activateWebBusinessSubscription } from '@/lib/payments/activateBusiness';
import { downgradeWebProToFreeBusiness } from '@/lib/payments/downgradeBusiness';

function isProStillActive(profile: {
  plan: string | null;
  subscriptionStatus: string | null;
  subscriptionEndsAt: Date | null;
}): boolean {
  if ((profile.plan || '').toLowerCase() !== 'business_pro') return false;
  if (profile.subscriptionStatus !== 'active') return false;
  if (!profile.subscriptionEndsAt) return true;
  return profile.subscriptionEndsAt.getTime() > Date.now();
}

/**
 * Activate free business plan or create MonoPay invoice for Business Pro.
 * Pro → free Business while Pro is paid: schedule (auto-renew off), Mini App parity.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await ensureBusinessModerationColumns();

    const body = await request.json();
    const planRaw = String(body.plan || 'business_pro');
    const paymentMethod = String(body.paymentMethod || 'direct');
    const forceImmediate = body.immediate === true;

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

    // Free plan
    if (price <= 0) {
      // Already free Business — no-op success
      if (
        (profile.plan || '').toLowerCase() === 'business' &&
        profile.subscriptionStatus === 'active'
      ) {
        if (!profile.isPublished) {
          const { publishOrModerateWebBusiness } = await import('@/lib/business-moderation');
          const moderationStatus = await publishOrModerateWebBusiness({
            userId,
            businessProfileId: profile.id,
            previous: {
              isPublished: profile.isPublished,
              subscriptionStatus: profile.subscriptionStatus,
              moderationStatus: profile.moderationStatus,
            },
          });
          return NextResponse.json({
            ok: true,
            activated: true,
            republished: true,
            plan: 'business',
            moderationStatus,
          });
        }
        return NextResponse.json({ ok: true, activated: true, plan: 'business', already: true });
      }

      // Active paid Pro → schedule downgrade (keep Pro until period ends)
      if (isProStillActive(profile) && !forceImmediate) {
        await prisma.businessProfile.update({
          where: { id: profile.id },
          data: { subscriptionAutoRenew: false, updatedAt: new Date() },
        });
        return NextResponse.json({
          ok: true,
          scheduled: true,
          plan: 'business',
          subscriptionAutoRenew: false,
          subscriptionEndsAt: profile.subscriptionEndsAt?.toISOString() ?? null,
        });
      }

      // Expired / ended Pro or draft → switch to free Business now
      if ((profile.plan || '').toLowerCase() === 'business_pro') {
        await downgradeWebProToFreeBusiness(
          userId,
          profile.id,
          profile.subscriptionEndsAt ?? new Date(),
        );
        return NextResponse.json({ ok: true, activated: true, plan: 'business', downgraded: true });
      }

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
      const moderationStatus = await activateWebBusinessSubscription(userId, profile.id, plan);
      return NextResponse.json({ ok: true, activated: true, plan, moderationStatus });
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
      const moderationStatus = await activateWebBusinessSubscription(userId, profile.id, plan);
      return NextResponse.json({ ok: true, activated: true, plan, moderationStatus });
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
      { error: monobankUserError(error, 'uk') },
      { status: 502 },
    );
  }
}

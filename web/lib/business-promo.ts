import { prisma } from '@/lib/prisma';
import { PROMOTION_PRICES, type PromotionType } from '@/lib/payments/paymentConstants';
import type { BusinessPlanId } from '@/lib/payments/businessConstants';

const BUSINESS_EXTRA_PROMOTION_DISCOUNT: Record<BusinessPlanId, number> = {
  business: 0.1,
  business_pro: 0.2,
};

function isBusinessProfileActive(profile: {
  subscriptionStatus: string;
}): boolean {
  if (profile.subscriptionStatus === 'draft') return false;
  return (
    profile.subscriptionStatus === 'active' || profile.subscriptionStatus === 'expired'
  );
}

export type BusinessPromotionPricing =
  | { kind: 'credit'; creditType: 'highlight' | 'top'; price: 0; basePrice: number }
  | {
      kind: 'paid';
      price: number;
      basePrice: number;
      discounted: boolean;
      discountPercent: number | null;
    };

export async function resolveBusinessPromotionPricing(
  userId: number,
  promotionType: PromotionType,
  listingId: number,
): Promise<BusinessPromotionPricing | null> {
  const basePrice = PROMOTION_PRICES[promotionType]?.price;
  if (basePrice == null) return null;

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT COALESCE("profileType", 'personal') as "profileType"
     FROM "Listing" WHERE id = ? AND "userId" = ? LIMIT 1`,
    listingId,
    userId,
  )) as Array<{ profileType: string }>;
  if (rows[0]?.profileType !== 'business') return null;

  // Expire overdue paid plans
  await prisma.$executeRawUnsafe(
    `UPDATE "BusinessProfile"
     SET "subscriptionStatus" = 'expired', "isPublished" = "isPublished", "updatedAt" = NOW()
     WHERE "userId" = ?
       AND "subscriptionStatus" = 'active'
       AND "subscriptionEndsAt" IS NOT NULL
       AND "subscriptionEndsAt" < NOW()
       AND COALESCE(plan, '') = 'business_pro'`,
    userId,
  );

  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile || !isBusinessProfileActive(profile)) return null;

  if (promotionType === 'highlighted' && profile.highlightCreditsRemaining > 0) {
    return { kind: 'credit', creditType: 'highlight', price: 0, basePrice };
  }
  if (promotionType === 'top_category' && profile.topCreditsRemaining > 0) {
    return { kind: 'credit', creditType: 'top', price: 0, basePrice };
  }

  const plan = (profile.plan || 'business').toLowerCase() as BusinessPlanId;
  if (plan in BUSINESS_EXTRA_PROMOTION_DISCOUNT) {
    const discount = BUSINESS_EXTRA_PROMOTION_DISCOUNT[plan];
    const price = Math.round(basePrice * (1 - discount) * 100) / 100;
    if (price < basePrice) {
      return {
        kind: 'paid',
        price,
        basePrice,
        discounted: true,
        discountPercent: Math.round(discount * 100),
      };
    }
  }

  return { kind: 'paid', price: basePrice, basePrice, discounted: false, discountPercent: null };
}

export async function consumeBusinessPromotionCredit(
  userId: number,
  creditType: 'highlight' | 'top',
): Promise<boolean> {
  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile || !isBusinessProfileActive(profile)) return false;

  if (creditType === 'highlight') {
    if (profile.highlightCreditsRemaining <= 0) return false;
    const updated = await prisma.$executeRawUnsafe(
      `UPDATE "BusinessProfile"
       SET "highlightCreditsRemaining" = "highlightCreditsRemaining" - 1, "updatedAt" = NOW()
       WHERE id = ? AND "highlightCreditsRemaining" > 0`,
      profile.id,
    );
    return Boolean(updated);
  }

  if (profile.topCreditsRemaining <= 0) return false;
  const updated = await prisma.$executeRawUnsafe(
    `UPDATE "BusinessProfile"
     SET "topCreditsRemaining" = "topCreditsRemaining" - 1, "updatedAt" = NOW()
     WHERE id = ? AND "topCreditsRemaining" > 0`,
    profile.id,
  );
  return Boolean(updated);
}

export async function getBusinessPromoCredits(userId: number): Promise<{
  highlight: number;
  top: number;
  plan: string | null;
} | null> {
  const profile = await prisma.businessProfile.findUnique({
    where: { userId },
    select: {
      highlightCreditsRemaining: true,
      topCreditsRemaining: true,
      plan: true,
      subscriptionStatus: true,
    },
  });
  if (!profile || !isBusinessProfileActive(profile)) return null;
  return {
    highlight: profile.highlightCreditsRemaining,
    top: profile.topCreditsRemaining,
    plan: profile.plan,
  };
}

import { prisma } from '@/lib/prisma';
import { publishOrModerateWebBusiness } from '@/lib/business-moderation';
import {
  BUSINESS_PLANS,
  BUSINESS_PLAN_MONTHLY_CREDITS,
  BUSINESS_SUBSCRIPTION_DAYS,
  type BusinessPlanId,
} from '@/lib/payments/businessConstants';

export async function activateWebBusinessSubscription(
  userId: number,
  businessProfileId: number,
  plan: BusinessPlanId,
): Promise<'approved' | 'pending'> {
  const credits = BUSINESS_PLAN_MONTHLY_CREDITS[plan];
  const now = new Date();
  const isFree = BUSINESS_PLANS[plan].price <= 0;
  const endsAt = isFree
    ? null
    : (() => {
        const d = new Date(now);
        d.setDate(d.getDate() + BUSINESS_SUBSCRIPTION_DAYS);
        return d;
      })();

  const previous = await prisma.businessProfile.findUnique({
    where: { id: businessProfileId },
    select: { isPublished: true, subscriptionStatus: true, moderationStatus: true },
  });

  await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      plan,
      subscriptionStatus: 'active',
      subscriptionEndsAt: endsAt,
      ...(isFree ? {} : { subscriptionAutoRenew: true }),
      highlightCreditsRemaining: credits.highlight,
      topCreditsRemaining: credits.top,
      updatedAt: now,
    },
  });

  // Touch user updatedAt so caches refresh
  await prisma.user.update({
    where: { id: userId },
    data: { updatedAt: now },
  }).catch(() => undefined);

  return publishOrModerateWebBusiness({
    userId,
    businessProfileId,
    previous,
  });
}

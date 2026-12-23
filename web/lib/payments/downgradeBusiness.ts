import { prisma } from '@/lib/prisma';

/**
 * End PRO → free Business (same semantics as Mini App).
 * Keeps listings published; clears Pro promo credits.
 */
export async function downgradeWebProToFreeBusiness(
  userId: number,
  businessProfileId: number,
  endedAt?: Date | null,
): Promise<void> {
  const now = new Date();
  const current = await prisma.businessProfile.findUnique({
    where: { id: businessProfileId },
    select: { isPublished: true },
  });
  await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      plan: 'business',
      subscriptionStatus: 'active',
      subscriptionEndsAt: endedAt ?? null,
      subscriptionAutoRenew: true,
      isPublished: current?.isPublished ?? false,
      highlightCreditsRemaining: 0,
      topCreditsRemaining: 0,
      updatedAt: now,
    },
  });

  await prisma.businessSubscriptionPurchase.updateMany({
    where: {
      businessProfileId,
      status: 'active',
    },
    data: {
      status: 'expired',
    },
  });

  await prisma.user
    .update({
      where: { id: userId },
      data: { updatedAt: now },
    })
    .catch(() => undefined);
}

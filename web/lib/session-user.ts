import { auth } from '@/auth';
import { ensureBusinessModerationColumns, prisma } from '@/lib/prisma';

export async function requireSessionUserId(): Promise<number | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (typeof id !== 'number') return null;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, isActive: true },
  });
  if (!user?.isActive) return null;
  return user.id;
}

export async function getSessionUser() {
  const userId = await requireSessionUserId();
  if (userId == null) return null;
  await ensureBusinessModerationColumns();
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      firstName: true,
      lastName: true,
      avatar: true,
      phone: true,
      username: true,
      balance: true,
      rating: true,
      reviewsCount: true,
      listingPackagesBalance: true,
      hasUsedFreeAd: true,
      telegramId: true,
      emailVerifiedAt: true,
      passwordHash: true,
      createdAt: true,
      businessProfile: {
        select: {
          id: true,
          businessName: true,
          logo: true,
          coverImage: true,
          description: true,
          city: true,
          plan: true,
          isPublished: true,
          subscriptionStatus: true,
          moderationStatus: true,
          rejectionReason: true,
          subscriptionEndsAt: true,
          subscriptionAutoRenew: true,
          highlightCreditsRemaining: true,
          topCreditsRemaining: true,
          followersCount: true,
        },
      },
    },
  });
}

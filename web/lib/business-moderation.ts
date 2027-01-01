import { prisma } from '@/lib/prisma';
import { applyManualBusinessListings } from '@/lib/listings';
import { notifyWebUser } from '@/lib/web-notifications';
import { isBusinessModerationApproved } from '@/lib/business-visibility';

export async function ensureBusinessModerationColumns(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "moderationStatus" TEXT NOT NULL DEFAULT 'approved'`,
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT`,
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3)`,
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "moderatedAt" TIMESTAMP(3)`,
  );
}

export async function submitWebBusinessToModeration(
  businessProfileId: number,
  opts?: { publish?: boolean },
): Promise<void> {
  await ensureBusinessModerationColumns();
  const now = new Date();
  await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      ...(opts?.publish === false ? {} : { isPublished: true }),
      moderationStatus: 'pending',
      rejectionReason: null,
      submittedAt: now,
      updatedAt: now,
    },
  });
}

export async function publishOrModerateWebBusiness(opts: {
  userId: number;
  businessProfileId: number;
  previous?: {
    isPublished: boolean;
    subscriptionStatus: string | null;
    moderationStatus?: string | null;
  } | null;
}): Promise<'approved' | 'pending'> {
  await ensureBusinessModerationColumns();
  const previous = opts.previous;
  const alreadyApproved =
    previous &&
    previous.subscriptionStatus === 'active' &&
    isBusinessModerationApproved(previous.moderationStatus) &&
    previous.moderationStatus !== 'pending' &&
    previous.moderationStatus !== 'rejected';

  if (alreadyApproved) {
    await prisma.businessProfile.update({
      where: { id: opts.businessProfileId },
      data: { isPublished: true, updatedAt: new Date() },
    });
    await applyManualBusinessListings(opts.userId).catch(() => undefined);
    return 'approved';
  }

  await submitWebBusinessToModeration(opts.businessProfileId);
  return 'pending';
}

export async function resubmitWebBusinessIfPublicContentChanged(
  userId: number,
  previous: {
    isPublished: boolean;
    subscriptionStatus: string | null;
    moderationStatus?: string | null;
  } | null,
): Promise<void> {
  if (!previous) return;
  if (previous.subscriptionStatus === 'draft' || !previous.subscriptionStatus) return;
  if (previous.moderationStatus === 'pending') return;
  const profile = await prisma.businessProfile.findUnique({
    where: { userId },
    select: { id: true, isPublished: true },
  });
  if (!profile) return;
  await submitWebBusinessToModeration(profile.id, { publish: profile.isPublished });
}

export async function notifyBusinessModerationResult(opts: {
  userId: number;
  approved: boolean;
  reason?: string | null;
}): Promise<void> {
  if (opts.approved) {
    await notifyWebUser({
      userId: opts.userId,
      type: 'business_moderation',
      titleUk: 'Бізнес-профіль схвалено',
      titleRu: 'Бизнес-профиль одобрен',
      bodyUk: 'Вітрина знову доступна покупцям.',
      bodyRu: 'Витрина снова доступна покупателям.',
      href: '/profile?mode=business',
    }).catch(() => undefined);
    return;
  }
  await notifyWebUser({
    userId: opts.userId,
    type: 'business_moderation',
    titleUk: 'Бізнес-профіль відхилено',
    titleRu: 'Бизнес-профиль отклонён',
    bodyUk: opts.reason
      ? `Причина: ${opts.reason}`
      : 'Виправте дані профілю і надішліть його знову.',
    bodyRu: opts.reason
      ? `Причина: ${opts.reason}`
      : 'Исправьте данные профиля и отправьте его снова.',
    href: '/business/edit',
  }).catch(() => undefined);
}

import { prisma } from '@/lib/prisma';
import { isBusinessModerationApproved } from '@/lib/businessCabinetState';
import { sendTelegramMessage } from '@/lib/telegram/telegramNotifications';

let ensured = false;

export async function ensureBusinessModerationColumns(): Promise<void> {
  if (ensured) return;
  try {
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
    ensured = true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!/already exists|duplicate column/i.test(msg)) {
      console.warn('[ensureBusinessModerationColumns]', msg);
    }
  }
}

export async function submitBusinessProfileToModeration(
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

export async function publishOrModerateBusinessProfile(opts: {
  userId: number;
  businessProfileId: number;
  previous?: {
    isPublished: unknown;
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
    const { ensureBusinessProfileConsistency } = await import(
      '@/lib/business/businessProfileConsistency'
    );
    await ensureBusinessProfileConsistency(opts.userId);
    return 'approved';
  }

  await submitBusinessProfileToModeration(opts.businessProfileId);
  const { ensureBusinessProfileConsistency } = await import(
    '@/lib/business/businessProfileConsistency'
  );
  await ensureBusinessProfileConsistency(opts.userId);
  return 'pending';
}

export async function resubmitBusinessIfPublicContentChanged(
  userId: number,
  previous: {
    isPublished: unknown;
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
  await submitBusinessProfileToModeration(profile.id, {
    publish: profile.isPublished === true,
  });
  const { ensureBusinessProfileConsistency } = await import(
    '@/lib/business/businessProfileConsistency'
  );
  await ensureBusinessProfileConsistency(userId);
}

export async function approveBusinessProfile(businessProfileId: number): Promise<void> {
  await ensureBusinessModerationColumns();
  const now = new Date();
  const profile = await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      moderationStatus: 'approved',
      rejectionReason: null,
      isPublished: true,
      moderatedAt: now,
      updatedAt: now,
    },
    select: { userId: true, businessName: true },
  });
  const { ensureBusinessProfileConsistency } = await import(
    '@/lib/business/businessProfileConsistency'
  );
  await ensureBusinessProfileConsistency(profile.userId);
  await notifyOwner(profile.userId, true, profile.businessName);
}

export async function rejectBusinessProfile(
  businessProfileId: number,
  reason: string,
): Promise<void> {
  await ensureBusinessModerationColumns();
  const now = new Date();
  const profile = await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      moderationStatus: 'rejected',
      rejectionReason: reason,
      isPublished: false,
      moderatedAt: now,
      updatedAt: now,
    },
    select: { userId: true, businessName: true },
  });
  const { ensureBusinessProfileConsistency } = await import(
    '@/lib/business/businessProfileConsistency'
  );
  await ensureBusinessProfileConsistency(profile.userId);
  await notifyOwner(profile.userId, false, profile.businessName, reason);
}

async function notifyOwner(
  userId: number,
  approved: boolean,
  businessName: string,
  reason?: string,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { telegramId: true },
  });
  if (!user?.telegramId) return;
  const name = businessName.trim() || 'Business';
  const message = approved
    ? `✅ Бізнес-профіль «${name}» схвалено. Вітрина знову доступна.`
    : `❌ Бізнес-профіль «${name}» відхилено.${reason ? `\nПричина: ${reason}` : ''}\nВиправте дані і надішліть профіль знову.`;
  await sendTelegramMessage(String(user.telegramId), message).catch(() => undefined);
}

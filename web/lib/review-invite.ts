import { prisma } from '@/lib/prisma';
import { notifyWebUser } from '@/lib/web-notifications';
import { businessHref } from '@/lib/urls';

const INVITE_DELAY_MS = 3 * 24 * 60 * 60 * 1000;

export async function scheduleWebBusinessReviewInvite(params: {
  viewerUserId: number;
  businessUserId: number;
  businessProfileId?: number | null;
  businessName?: string | null;
}): Promise<void> {
  if (params.viewerUserId === params.businessUserId) return;

  const due = new Date(Date.now() + INVITE_DELAY_MS);
  const existing = await prisma.businessReviewInvite.findUnique({
    where: {
      viewerUserId_businessUserId: {
        viewerUserId: params.viewerUserId,
        businessUserId: params.businessUserId,
      },
    },
  });

  if (existing) {
    if (existing.status === 'completed' || existing.status === 'declined' || existing.status === 'sent') {
      return;
    }
    await prisma.businessReviewInvite.update({
      where: { id: existing.id },
      data: {
        inviteDueAt: due,
        businessName: params.businessName ?? existing.businessName,
        businessProfileId: params.businessProfileId ?? existing.businessProfileId,
        contactedAt: new Date(),
        updatedAt: new Date(),
      },
    });
    return;
  }

  const prior = await prisma.review.findFirst({
    where: { userId: params.viewerUserId, targetId: params.businessUserId },
    select: { id: true },
  });
  if (prior) return;

  await prisma.businessReviewInvite.create({
    data: {
      viewerUserId: params.viewerUserId,
      businessUserId: params.businessUserId,
      businessProfileId: params.businessProfileId ?? null,
      businessName: params.businessName ?? null,
      inviteDueAt: due,
      status: 'pending',
    },
  });
}

/** Send due review invites to web users (inbox/email) and Telegram when linked. */
export async function processDueWebBusinessReviewInvites(limit = 40): Promise<{
  sent: number;
  failed: number;
}> {
  const now = new Date();
  const due = await prisma.businessReviewInvite.findMany({
    where: { status: 'pending', inviteDueAt: { lte: now } },
    orderBy: { inviteDueAt: 'asc' },
    take: limit,
  });

  let sent = 0;
  let failed = 0;

  for (const invite of due) {
    try {
      const alreadyReviewed = await prisma.review.findFirst({
        where: { userId: invite.viewerUserId, targetId: invite.businessUserId },
        select: { id: true },
      });
      if (alreadyReviewed) {
        await prisma.businessReviewInvite.update({
          where: { id: invite.id },
          data: { status: 'completed', updatedAt: new Date() },
        });
        continue;
      }

      const [viewer, profile] = await Promise.all([
        prisma.user.findUnique({
          where: { id: invite.viewerUserId },
          select: { id: true, telegramId: true, email: true, isActive: true },
        }),
        prisma.businessProfile.findUnique({
          where: { userId: invite.businessUserId },
          select: { businessName: true, id: true },
        }),
      ]);

      if (!viewer?.isActive || (!viewer.telegramId && !viewer.email)) {
        await prisma.businessReviewInvite.update({
          where: { id: invite.id },
          data: { status: 'declined', updatedAt: new Date() },
        });
        continue;
      }

      const name = invite.businessName || profile?.businessName || 'Business';
      const href = profile?.id ? businessHref(profile.id, name) : '/profile';
      await notifyWebUser({
        userId: invite.viewerUserId,
        type: 'review_invite',
        titleUk: 'Залиште відгук',
        titleRu: 'Оставьте отзыв',
        bodyUk: `Ви звʼязувалися з «${name}». Якщо угода відбулася, залиште відгук.`,
        bodyRu: `Вы связывались с «${name}». Если сделка состоялась, оставьте отзыв.`,
        href,
      });

      await prisma.businessReviewInvite.update({
        where: { id: invite.id },
        data: { status: 'sent', inviteSentAt: new Date(), updatedAt: new Date() },
      });
      sent += 1;
    } catch (error) {
      console.error('[processDueWebBusinessReviewInvites]', invite.id, error);
      failed += 1;
    }
  }

  return { sent, failed };
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { isBusinessProfilePubliclyVisible, publishedBusinessWhere } from '@/lib/business-visibility';

type Ctx = { params: Promise<{ id: string }> | { id: string } };

async function loadProfile(id: number) {
  return prisma.businessProfile.findFirst({
    where: {
      id,
      ...publishedBusinessWhere,
    },
    select: {
      id: true,
      userId: true,
      followersCount: true,
      isPublished: true,
      subscriptionStatus: true,
      moderationStatus: true,
    },
  });
}

export async function GET(_request: NextRequest, context: Ctx) {
  const p = context.params instanceof Promise ? await context.params : context.params;
  const id = Number(p.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const profile = await loadProfile(id);
  if (!profile) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const userId = await requireSessionUserId();
  let following = false;
  if (userId != null) {
    const row = await prisma.businessFollow.findUnique({
      where: {
        businessProfileId_followerUserId: {
          businessProfileId: profile.id,
          followerUserId: userId,
        },
      },
      select: { id: true },
    });
    following = !!row;
  }
  return NextResponse.json({
    following,
    followersCount: profile.followersCount || 0,
    isOwner: userId != null && userId === profile.userId,
  });
}

export async function POST(_request: NextRequest, context: Ctx) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const p = context.params instanceof Promise ? await context.params : context.params;
    const id = Number(p.id);
    if (!Number.isFinite(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });

    const profile = await prisma.businessProfile.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        followersCount: true,
        isPublished: true,
        subscriptionStatus: true,
        moderationStatus: true,
      },
    });
    if (!profile) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (profile.userId === userId) {
      return NextResponse.json({ error: 'Cannot follow yourself' }, { status: 400 });
    }

    const existing = await prisma.businessFollow.findUnique({
      where: {
        businessProfileId_followerUserId: {
          businessProfileId: profile.id,
          followerUserId: userId,
        },
      },
    });

    if (existing) {
      await prisma.businessFollow.delete({ where: { id: existing.id } });
      const updated = await prisma.businessProfile.update({
        where: { id: profile.id },
        data: { followersCount: Math.max(0, (profile.followersCount || 0) - 1) },
      });
      return NextResponse.json({
        following: false,
        followersCount: updated.followersCount,
      });
    }

    const visible = isBusinessProfilePubliclyVisible(profile);
    if (!visible) {
      return NextResponse.json({ error: 'Business profile not active' }, { status: 404 });
    }

    await prisma.businessFollow.create({
      data: { businessProfileId: profile.id, followerUserId: userId },
    });
    const updated = await prisma.businessProfile.update({
      where: { id: profile.id },
      data: { followersCount: { increment: 1 } },
    });
    return NextResponse.json({
      following: true,
      followersCount: updated.followersCount,
    });
  } catch (error) {
    console.error('[POST /api/business/:id/follow]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

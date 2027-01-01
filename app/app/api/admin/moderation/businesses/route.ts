import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/utils/adminAuth';
import {
  approveBusinessProfile,
  ensureBusinessModerationColumns,
  rejectBusinessProfile,
} from '@/lib/business/businessModeration';
import { notifyBusinessModerationResult } from '@/lib/business/businessModerationNotifyWeb';

export async function GET(request: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await ensureBusinessModerationColumns();

    const limit = Math.max(1, Math.min(100, parseInt(request.nextUrl.searchParams.get('limit') || '50', 10) || 50));
    const offset = Math.max(0, parseInt(request.nextUrl.searchParams.get('offset') || '0', 10) || 0);

    const [profiles, total] = await Promise.all([
      prisma.businessProfile.findMany({
        where: { moderationStatus: 'pending' },
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
        include: {
          user: {
            select: {
              id: true,
              telegramId: true,
              username: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),
      prisma.businessProfile.count({ where: { moderationStatus: 'pending' } }),
    ]);

    return NextResponse.json({
      profiles: profiles.map((p) => ({
        id: p.id,
        businessName: p.businessName,
        description: p.description,
        city: p.city,
        category: p.category,
        subcategory: p.subcategory,
        logo: p.logo,
        coverImage: p.coverImage,
        phone: p.phone,
        telegram: p.telegram,
        website: p.website,
        instagram: p.instagram,
        plan: p.plan,
        submittedAt: p.submittedAt?.toISOString() ?? p.updatedAt.toISOString(),
        user: {
          id: p.user.id,
          telegramId: p.user.telegramId != null ? String(p.user.telegramId) : null,
          username: p.user.username,
          firstName: p.user.firstName,
          lastName: p.user.lastName,
          email: p.user.email,
        },
      })),
      total,
      hasMore: offset + profiles.length < total,
    });
  } catch (error) {
    console.error('[admin/moderation/businesses GET]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await ensureBusinessModerationColumns();

    const body = await request.json();
    const businessProfileId = Number(body.businessProfileId);
    const action = String(body.action || '');
    if (!Number.isFinite(businessProfileId) || businessProfileId <= 0) {
      return NextResponse.json({ error: 'Invalid businessProfileId' }, { status: 400 });
    }

    const profile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
      select: { id: true, userId: true, moderationStatus: true },
    });
    if (!profile) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (profile.moderationStatus !== 'pending') {
      return NextResponse.json({ error: 'Профіль уже не в черзі' }, { status: 409 });
    }

    if (action === 'approve') {
      await approveBusinessProfile(businessProfileId);
      await notifyBusinessModerationResult({ userId: profile.userId, approved: true }).catch(
        () => undefined,
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'reject') {
      const reason = String(body.reason || '').trim();
      if (!reason) {
        return NextResponse.json({ error: 'Вкажіть причину відхилення' }, { status: 400 });
      }
      await rejectBusinessProfile(businessProfileId, reason);
      await notifyBusinessModerationResult({
        userId: profile.userId,
        approved: false,
        reason,
      }).catch(() => undefined);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('[admin/moderation/businesses POST]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

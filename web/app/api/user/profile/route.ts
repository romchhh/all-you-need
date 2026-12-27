import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import { normalizePhone, saveUserAvatar, updateSessionProfile } from '@/lib/profile';
import { toPublicUrl } from '@/lib/media';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { passwordHash, ...safeUser } = user;
    return NextResponse.json({
      ...safeUser,
      hasPassword: Boolean(passwordHash),
      telegramId: user.telegramId != null ? String(user.telegramId) : null,
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      createdAt: user.createdAt.toISOString(),
      businessProfile: user.businessProfile
        ? {
            ...user.businessProfile,
            subscriptionEndsAt: user.businessProfile.subscriptionEndsAt
              ? user.businessProfile.subscriptionEndsAt.toISOString()
              : null,
          }
        : null,
      avatarUrl: user.avatar ? toPublicUrl(user.avatar) : null,
    });
  } catch (error) {
    console.error('[GET /api/user/profile]', error);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const contentType = request.headers.get('content-type') || '';
    let firstName = '';
    let lastName = '';
    let phoneRaw = '';
    let avatarFile: Blob | null = null;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      firstName = String(form.get('firstName') || '');
      lastName = String(form.get('lastName') || '');
      phoneRaw = String(form.get('phone') || '');
      const file = form.get('avatar');
      // Undici may yield Blob (not File) — still persist if it has bytes
      if (file instanceof Blob && file.size > 0) avatarFile = file;
    } else {
      const body = await request.json();
      firstName = String(body.firstName || '');
      lastName = String(body.lastName || '');
      phoneRaw = String(body.phone || '');
    }

    if (!firstName.trim()) {
      return NextResponse.json({ error: 'firstName required' }, { status: 400 });
    }

    let phone: string | null = null;
    try {
      phone = normalizePhone(phoneRaw);
    } catch {
      return NextResponse.json({ error: 'Invalid phone number format' }, { status: 400 });
    }

    let avatarPath: string | undefined;
    if (avatarFile) {
      try {
        avatarPath = await saveUserAvatar(userId, avatarFile);
      } catch (error) {
        if (error instanceof Error && error.message === 'AVATAR_TOO_LARGE') {
          return NextResponse.json({ error: 'File size exceeds 5MB limit' }, { status: 400 });
        }
        throw error;
      }
    }

    const updated = await updateSessionProfile(userId, {
      firstName,
      lastName,
      phone,
      avatarPath,
    });

    return NextResponse.json({
      ok: true,
      user: {
        ...updated,
        avatarUrl: updated.avatar ? toPublicUrl(updated.avatar) : null,
      },
    });
  } catch (error) {
    console.error('[PUT /api/user/profile]', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return PUT(request);
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserIdAndActive } from '@/utils/userHelpers';
import { deleteUserAvatarFiles } from '@/lib/server/avatarFiles';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';
import sharp from 'sharp';

async function handleRequest(request: NextRequest) {
  try {
    const formData = await request.formData();
    const telegramId = formData.get('telegramId') as string;
    const firstName = formData.get('firstName') as string;
    const lastName = formData.get('lastName') as string;
    const phone = formData.get('phone') as string | null;
    const avatarEntry = formData.get('avatar');
    const avatarFile =
      avatarEntry instanceof Blob && avatarEntry.size > 0 ? avatarEntry : null;

    if (!telegramId) {
      return NextResponse.json(
        { error: 'telegramId is required' },
        { status: 400 }
      );
    }

    const telegramIdNum = parseInt(telegramId);
    const u = await getUserIdAndActive(telegramIdNum);
    if (!u) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (!u.isActive) {
      return NextResponse.json({ error: 'blocked' }, { status: 403 });
    }

    let avatarPath: string | null = null;

    if (avatarFile) {
      const MAX_FILE_SIZE = 5 * 1024 * 1024;
      if (avatarFile.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: 'File size exceeds 5MB limit' },
          { status: 400 }
        );
      }

      const uploadsDir = join(process.cwd(), 'public', 'avatars');
      if (!existsSync(uploadsDir)) {
        await mkdir(uploadsDir, { recursive: true });
      }

      await deleteUserAvatarFiles(telegramId);

      const bytes = Buffer.from(await avatarFile.arrayBuffer());
      let out: Buffer;
      try {
        out = await sharp(bytes)
          .rotate()
          .resize(800, 800, { fit: 'cover', position: 'centre' })
          .jpeg({ quality: 88, mozjpeg: true })
          .toBuffer();
      } catch (err) {
        console.error('[profile/update] sharp failed, saving original bytes', err);
        out = bytes;
      }

      // Versioned filename busts immutable caches
      const filename = `avatar_${telegramId}_${Date.now()}.jpg`;
      const filepath = join(uploadsDir, filename);
      await writeFile(filepath, out);
      avatarPath = `/avatars/${filename}`;
    }

    let normalizedPhone: string | null = null;
    if (phone && phone.trim()) {
      let cleaned = phone.trim().replace(/[^\d+]/g, '');

      if (cleaned.startsWith('+380')) {
        normalizedPhone = cleaned;
      } else if (cleaned.startsWith('380')) {
        normalizedPhone = '+' + cleaned;
      } else if (cleaned.startsWith('0') && cleaned.length === 10) {
        normalizedPhone = '+380' + cleaned.substring(1);
      } else if (cleaned.length === 9 && /^[0-9]{9}$/.test(cleaned)) {
        normalizedPhone = '+380' + cleaned;
      } else if (cleaned.startsWith('+')) {
        normalizedPhone = cleaned;
      } else {
        return NextResponse.json(
          { error: 'Invalid phone number format' },
          { status: 400 }
        );
      }
    }

    const updateData: {
      firstName: string | null;
      lastName: string | null;
      phone: string | null;
    } = {
      firstName: firstName || null,
      lastName: lastName || null,
      phone: normalizedPhone,
    };

    const updateTime = new Date().toISOString().replace('T', ' ').substring(0, 19);

    if (avatarPath) {
      await prisma.$executeRawUnsafe(
        `UPDATE User 
         SET 
           firstName = ?,
           lastName = ?,
           phone = ?,
           avatar = ?,
           updatedAt = ?
         WHERE CAST(telegramId AS TEXT) = ?`,
        updateData.firstName,
        updateData.lastName,
        updateData.phone,
        avatarPath,
        updateTime,
        telegramIdNum
      );
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE User 
         SET 
           firstName = ?,
           lastName = ?,
           phone = ?,
           updatedAt = ?
         WHERE CAST(telegramId AS TEXT) = ?`,
        updateData.firstName,
        updateData.lastName,
        updateData.phone,
        updateTime,
        telegramIdNum
      );
    }

    const updatedUsers = await prisma.$queryRawUnsafe(
      `SELECT 
        id,
        CAST(telegramId AS TEXT) as telegramId,
        username,
        firstName,
        lastName,
        phone,
        avatar,
        balance,
        rating,
        reviewsCount,
        createdAt
      FROM User
      WHERE CAST(telegramId AS TEXT) = ?`,
      telegramIdNum
    ) as Array<{
      id: number;
      telegramId: number;
      username: string | null;
      firstName: string | null;
      lastName: string | null;
      phone: string | null;
      avatar: string | null;
      balance: number;
      rating: number;
      reviewsCount: number;
      createdAt: string;
    }>;

    const user = updatedUsers[0];

    return NextResponse.json({
      id: user.id,
      telegramId: user.telegramId.toString(),
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      avatar: user.avatar,
      balance: user.balance,
      rating: user.rating,
      reviewsCount: user.reviewsCount,
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json(
      { error: 'Failed to update profile', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  return handleRequest(request);
}

export async function POST(request: NextRequest) {
  return handleRequest(request);
}

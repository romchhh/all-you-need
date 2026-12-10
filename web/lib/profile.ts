import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { existsSync } from 'fs';
import { prisma } from '@/lib/prisma';
import { normalizePhone } from '@/lib/profile-client';

export { normalizePhone, validatePhoneInput } from '@/lib/profile-client';

const AVATAR_ROOT = path.join(process.cwd(), 'public', 'uploads', 'avatars');
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export async function saveUserAvatar(userId: number, file: File): Promise<string> {
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('AVATAR_TOO_LARGE');
  }
  await mkdir(AVATAR_ROOT, { recursive: true });

  const originalName = file.name || 'avatar.jpg';
  const extension = originalName.split('.').pop()?.toLowerCase() || 'jpg';
  const valid = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const finalExt = valid.includes(extension) ? extension : 'jpg';
  const filename = `avatar_user_${userId}.${finalExt}`;
  const filepath = path.join(AVATAR_ROOT, filename);

  // Remove previous avatar_user_* files for this user
  for (const ext of valid) {
    const prev = path.join(AVATAR_ROOT, `avatar_user_${userId}.${ext}`);
    if (existsSync(prev) && prev !== filepath) {
      try {
        await unlink(prev);
      } catch {
        /* ignore */
      }
    }
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(filepath, bytes);
  return `/uploads/avatars/${filename}`;
}

export async function updateSessionProfile(
  userId: number,
  data: {
    firstName: string;
    lastName: string;
    phone: string | null;
    avatarPath?: string | null;
  },
) {
  const firstName = data.firstName.trim();
  const lastName = data.lastName.trim();
  const name = [firstName, lastName].filter(Boolean).join(' ') || null;

  return prisma.user.update({
    where: { id: userId },
    data: {
      firstName: firstName || null,
      lastName: lastName || null,
      name,
      phone: data.phone,
      ...(data.avatarPath ? { avatar: data.avatarPath } : {}),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      name: true,
      phone: true,
      avatar: true,
      email: true,
      username: true,
      balance: true,
      rating: true,
      reviewsCount: true,
      listingPackagesBalance: true,
    },
  });
}

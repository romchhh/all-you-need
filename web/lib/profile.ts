import { mkdir, unlink, writeFile, readdir } from 'fs/promises';
import path from 'path';
import { existsSync } from 'fs';
import { prisma } from '@/lib/prisma';
import { normalizePhone } from '@/lib/profile-client';

export { normalizePhone, validatePhoneInput } from '@/lib/profile-client';

/**
 * Prefer shared Mini App avatars dir (monorepo / Docker mount) so bot + app + web
 * read the same files. Fall back to web/public/avatars.
 */
function resolveAvatarRoot(): { absDir: string; publicPrefix: string } {
  if (process.env.AVATARS_UPLOAD_DIR) {
    return { absDir: process.env.AVATARS_UPLOAD_DIR, publicPrefix: '/avatars' };
  }
  const shared = path.join(process.cwd(), '..', 'app', 'public', 'avatars');
  const scoped = path.join(process.cwd(), 'public', 'avatars');
  const absDir = existsSync(path.dirname(shared)) ? shared : scoped;
  return { absDir, publicPrefix: '/avatars' };
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const VALID_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif'] as const;

function sniffImageExt(bytes: Buffer, fallback: string): string {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  if (bytes.length >= 6 && (bytes.toString('ascii', 0, 6) === 'GIF87a' || bytes.toString('ascii', 0, 6) === 'GIF89a')) {
    return 'gif';
  }
  // HEIC/unknown labeled as jpg → browsers cannot render; keep fallback only if valid
  return VALID_EXT.includes(fallback as (typeof VALID_EXT)[number]) ? fallback : 'jpg';
}

export async function saveUserAvatar(userId: number, file: Blob): Promise<string> {
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('AVATAR_TOO_LARGE');
  }
  const { absDir, publicPrefix } = resolveAvatarRoot();
  await mkdir(absDir, { recursive: true });

  const originalName = 'name' in file && typeof (file as File).name === 'string' ? (file as File).name : 'avatar.jpg';
  const extension = originalName.split('.').pop()?.toLowerCase() || 'jpg';
  const bytes = Buffer.from(await file.arrayBuffer());
  const finalExt = sniffImageExt(bytes, extension === 'jpeg' ? 'jpg' : extension);

  // Versioned name — busts immutable CDN/browser caches
  const filename = `avatar_user_${userId}_${Date.now()}.${finalExt}`;
  const filepath = path.join(/* turbopackIgnore: true */ absDir, filename);

  // Remove previous avatar_user_* files for this user
  try {
    const files = await readdir(/* turbopackIgnore: true */ absDir);
    const prefix = `avatar_user_${userId}`;
    await Promise.all(
      files
        .filter((f) => f === `${prefix}` || f.startsWith(`${prefix}.`) || f.startsWith(`${prefix}_`))
        .filter((f) => f !== filename)
        .map(async (f) => {
          try {
            await unlink(path.join(/* turbopackIgnore: true */ absDir, f));
          } catch {
            /* ignore */
          }
        }),
    );
  } catch {
    /* dir empty */
  }

  await writeFile(filepath, bytes);
  return `${publicPrefix}/${filename}`;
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

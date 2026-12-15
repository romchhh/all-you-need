import { join } from 'path';
import { readdirNames, unlinkFile } from '@/lib/server/nodeFs';

const SAFE_FILENAME = /^[a-zA-Z0-9._-]+$/;

/** Видаляє старі аватари користувача (avatar_{telegramId}.* та avatar_user_{id}_*). */
export async function deleteUserAvatarFiles(
  telegramId: string,
  dbUserId?: number | null,
): Promise<void> {
  if (!/^\d+$/.test(telegramId)) return;

  const prefixes = [`avatar_${telegramId}`];
  if (dbUserId && Number.isFinite(dbUserId)) {
    prefixes.push(`avatar_user_${dbUserId}`);
  }
  const avatarsDir = join(process.cwd(), 'public', 'avatars');

  let files: string[];
  try {
    files = await readdirNames(avatarsDir);
  } catch {
    return;
  }

  for (const file of files) {
    if (!SAFE_FILENAME.test(file)) continue;
    const match = prefixes.some(
      (prefix) => file === prefix || file.startsWith(`${prefix}.`) || file.startsWith(`${prefix}_`),
    );
    if (!match) continue;
    try {
      await unlinkFile(join(avatarsDir, file));
    } catch {
      /* ignore */
    }
  }
}

import { prisma } from '@/lib/prisma';

let ensured = false;

async function ensureWebNotificationTable(): Promise<void> {
  if (ensured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "WebNotification" (
      id SERIAL PRIMARY KEY,
      "userId" INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      href TEXT,
      "readAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW()
    )
  `);
  ensured = true;
}

/** Cabinet notification for web owners after admin approve/reject. */
export async function notifyBusinessModerationResult(opts: {
  userId: number;
  approved: boolean;
  reason?: string | null;
}): Promise<void> {
  await ensureWebNotificationTable();
  const title = opts.approved ? 'Бізнес-профіль схвалено' : 'Бізнес-профіль відхилено';
  const body = opts.approved
    ? 'Вітрина знову доступна покупцям.'
    : opts.reason
      ? `Причина: ${opts.reason}`
      : 'Виправте дані профілю і надішліть його знову.';
  const href = opts.approved ? '/profile?mode=business' : '/business/edit';
  await prisma.$executeRawUnsafe(
    `INSERT INTO "WebNotification" ("userId", type, title, body, href, "createdAt")
     VALUES (?, 'business_moderation', ?, ?, ?, NOW())`,
    opts.userId,
    title,
    body,
    href,
  );
}

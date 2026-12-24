import { prisma } from '@/lib/prisma';
import { sendEmail } from '@/lib/email';

let ensured = false;

export async function ensureWebNotificationTable(): Promise<void> {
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
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "WebNotification_userId_createdAt_idx" ON "WebNotification" ("userId", "createdAt")`,
  );
  ensured = true;
}

export async function notifyWebUser(opts: {
  userId: number;
  type: string;
  titleUk: string;
  titleRu: string;
  bodyUk: string;
  bodyRu: string;
  href?: string | null;
}): Promise<void> {
  await ensureWebNotificationTable();
  const user = await prisma.user.findUnique({
    where: { id: opts.userId },
    select: { email: true, telegramId: true },
  });
  if (!user) return;

  await prisma.$executeRawUnsafe(
    `INSERT INTO "WebNotification" ("userId", type, title, body, href, "createdAt")
     VALUES (?, ?, ?, ?, ?, NOW())`,
    opts.userId,
    opts.type,
    opts.titleUk,
    opts.bodyUk,
    opts.href || null,
  );

  if (user.telegramId) {
    const token = (process.env.TELEGRAM_BOT_TOKEN || process.env.TOKEN || '').trim();
    if (token) {
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: String(user.telegramId),
          text: `${opts.titleUk}\n\n${opts.bodyUk}`,
        }),
      }).catch((err) => console.error('[notifyWebUser] telegram', err));
    }
  }

  if (user.email) {
    await sendEmail({
      to: user.email,
      subject: opts.titleUk,
      text: `${opts.bodyUk}\n\n${opts.bodyRu}`,
      html: `<p><b>${opts.titleUk}</b></p><p>${opts.bodyUk}</p><p>${opts.bodyRu}</p>`,
    }).catch((err) => console.error('[notifyWebUser] email', err));
  }
}

export type WebNotificationRow = {
  id: number;
  type: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export async function listWebNotifications(userId: number): Promise<WebNotificationRow[]> {
  await ensureWebNotificationTable();
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT id, type, title, body, href, "readAt", "createdAt"
     FROM "WebNotification"
     WHERE "userId" = ?
     ORDER BY "createdAt" DESC
     LIMIT 80`,
    userId,
  )) as Array<{
    id: number;
    type: string;
    title: string;
    body: string;
    href: string | null;
    readAt: Date | string | null;
    createdAt: Date | string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    href: row.href,
    readAt: row.readAt ? new Date(row.readAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
  }));
}

export async function unreadWebNotificationCount(userId: number): Promise<number> {
  await ensureWebNotificationTable();
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS cnt FROM "WebNotification" WHERE "userId" = ? AND "readAt" IS NULL`,
    userId,
  )) as Array<{ cnt: number }>;
  return Number(rows[0]?.cnt || 0);
}

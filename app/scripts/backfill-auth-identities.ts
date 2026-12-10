/**
 * Backfill AuthIdentity for User rows that have telegramId but no telegram identity.
 * Safe to re-run. Prefer prisma migrate (SQL already inserts); this is a fallback.
 *
 *   cd app && npx tsx scripts/backfill-auth-identities.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    where: { telegramId: { not: null } },
    select: { id: true, telegramId: true },
  });

  let created = 0;
  for (const u of users) {
    if (u.telegramId == null) continue;
    const providerUserId = u.telegramId.toString();
    const existing = await prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: 'telegram',
          providerUserId,
        },
      },
    });
    if (existing) continue;
    await prisma.authIdentity.create({
      data: {
        userId: u.id,
        provider: 'telegram',
        providerUserId,
      },
    });
    created += 1;
  }

  console.log(`[backfill-auth-identities] users=${users.length} created=${created}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

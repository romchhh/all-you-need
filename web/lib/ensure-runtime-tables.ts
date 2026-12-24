import { prisma } from '@/lib/prisma';

let searchReady = false;
let shareReady = false;

export async function ensureSearchSubscriptionTable(): Promise<void> {
  if (searchReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SearchSubscription" (
      id SERIAL PRIMARY KEY,
      "userId" INTEGER NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
      "queryKey" TEXT NOT NULL,
      "queryText" TEXT NOT NULL,
      "entityMode" TEXT NOT NULL DEFAULT 'listings',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "SearchSubscription_userId_queryKey_entityMode_key"
    ON "SearchSubscription" ("userId", "queryKey", "entityMode")
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "SearchSubscription_userId_idx" ON "SearchSubscription" ("userId")
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "SearchSubscription_queryKey_idx" ON "SearchSubscription" ("queryKey")
  `);
  searchReady = true;
}

export async function ensureShareChatTables(): Promise<void> {
  if (shareReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ShareChatCatalog" (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT,
      "avatarUrl" TEXT,
      "cityKey" TEXT,
      "categorySlug" TEXT,
      language TEXT NOT NULL DEFAULT 'ru',
      "memberCount" INTEGER NOT NULL DEFAULT 0,
      "postingAllowed" BOOLEAN NOT NULL DEFAULT TRUE,
      "inviteLink" TEXT,
      "sortOrder" INTEGER NOT NULL DEFAULT 0,
      "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "UserShareChat" (
      id SERIAL PRIMARY KEY,
      "userId" INTEGER NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
      "catalogChatId" INTEGER REFERENCES "ShareChatCatalog"(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      subtitle TEXT,
      "inviteLink" TEXT,
      language TEXT NOT NULL DEFAULT 'ru',
      "memberCount" INTEGER NOT NULL DEFAULT 0,
      "isSaved" BOOLEAN NOT NULL DEFAULT TRUE,
      source TEXT NOT NULL DEFAULT 'custom',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ShareDistributionLog" (
      id SERIAL PRIMARY KEY,
      "listingId" INTEGER NOT NULL,
      "userId" INTEGER NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
      "chatText" TEXT NOT NULL,
      "catalogChatIds" TEXT,
      "customChatIds" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "UserShareChat_userId_idx" ON "UserShareChat" ("userId")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "ShareDistributionLog_listingId_idx" ON "ShareDistributionLog" ("listingId")`,
  );
  shareReady = true;
}

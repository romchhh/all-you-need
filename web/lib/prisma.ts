import { PrismaClient } from '@prisma/client';
import { withPrismaPool } from '@/lib/prisma-url';
import { toPgParams } from '@/lib/dbSql';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  createdViaEnsured?: boolean;
  pricingSourceEnsured?: boolean;
  rawSqlPatched?: boolean;
};

const datasourceUrl = withPrismaPool(process.env.DATABASE_URL, { connectionLimit: 3 });

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
  });

/** Adapt raw SQL (? → $n, datetime → NOW) for PostgreSQL — same as Mini App. */
function patchRawSql(client: PrismaClient) {
  if (globalForPrisma.rawSqlPatched) return;
  const origQuery = client.$queryRawUnsafe.bind(client);
  const origExecute = client.$executeRawUnsafe.bind(client);

  (client as unknown as { $queryRawUnsafe: typeof client.$queryRawUnsafe }).$queryRawUnsafe = (
    sql: string,
    ...params: unknown[]
  ) => {
    const { sql: q, params: p } = toPgParams(sql, params);
    return origQuery(q, ...p);
  };
  (client as unknown as { $executeRawUnsafe: typeof client.$executeRawUnsafe }).$executeRawUnsafe = (
    sql: string,
    ...params: unknown[]
  ) => {
    const { sql: q, params: p } = toPgParams(sql, params);
    return origExecute(q, ...p);
  };
  globalForPrisma.rawSqlPatched = true;
}

patchRawSql(prisma);

// Always reuse one client per process (avoids connection leaks under load).
globalForPrisma.prisma = prisma;

/** Ensure Listing.createdVia exists (prod may lag behind Prisma schema). */
export async function ensureCreatedViaColumn(): Promise<void> {
  if (globalForPrisma.createdViaEnsured) return;
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "createdVia" TEXT NOT NULL DEFAULT 'mini_app'`,
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!/already exists|duplicate column/i.test(msg)) {
      console.warn('[ensureCreatedViaColumn]', msg);
    }
  } finally {
    globalForPrisma.createdViaEnsured = true;
  }
}

/** Ensure PromotionPurchase.pricingSource exists (local/prod DB may lag behind schema). */
export async function ensurePricingSourceColumn(): Promise<void> {
  if (globalForPrisma.pricingSourceEnsured) return;
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "PromotionPurchase" ADD COLUMN IF NOT EXISTS "pricingSource" TEXT NOT NULL DEFAULT 'catalog'`,
    );
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "PromotionPurchase_pricingSource_idx" ON "PromotionPurchase" ("pricingSource")`,
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!/already exists|duplicate column/i.test(msg)) {
      console.warn('[ensurePricingSourceColumn]', msg);
    }
  } finally {
    globalForPrisma.pricingSourceEnsured = true;
  }
}

/** Ensure BusinessProfile moderation columns exist (prod/local DB may lag behind schema). */
export async function ensureBusinessModerationColumns(): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "moderationStatus" TEXT NOT NULL DEFAULT 'approved'`,
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT`,
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3)`,
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "moderatedAt" TIMESTAMP(3)`,
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!/already exists|duplicate column/i.test(msg)) {
      console.warn('[ensureBusinessModerationColumns]', msg);
    }
  }
}

import { PrismaClient } from '@prisma/client';
import { withPrismaPool } from '@/lib/prisma-url';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  createdViaEnsured?: boolean;
};

const datasourceUrl = withPrismaPool(process.env.DATABASE_URL, { connectionLimit: 3 });

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
  });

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

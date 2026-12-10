import { PrismaClient } from '@prisma/client';
import { withPrismaPool } from '@/lib/prisma-url';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const datasourceUrl = withPrismaPool(process.env.DATABASE_URL, { connectionLimit: 3 });

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
  });

// Always reuse one client per process (avoids connection leaks under load).
globalForPrisma.prisma = prisma;

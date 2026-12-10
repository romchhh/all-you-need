/** Append Prisma pool caps so app + web + bot don't exhaust Postgres. */
export function withPrismaPool(
  databaseUrl: string | undefined,
  defaults: { connectionLimit: number; poolTimeout?: number } = { connectionLimit: 5 },
): string | undefined {
  if (!databaseUrl) return undefined;
  try {
    const url = new URL(databaseUrl);
    if (!url.searchParams.has('connection_limit')) {
      url.searchParams.set(
        'connection_limit',
        process.env.PRISMA_CONNECTION_LIMIT || String(defaults.connectionLimit),
      );
    }
    if (!url.searchParams.has('pool_timeout')) {
      url.searchParams.set(
        'pool_timeout',
        process.env.PRISMA_POOL_TIMEOUT || String(defaults.poolTimeout ?? 10),
      );
    }
    return url.toString();
  } catch {
    return databaseUrl;
  }
}

import { ensurePricingSourceColumn, prisma } from '@/lib/prisma';

export type BusinessProfileStatsPayload = {
  followersCount: number;
  profileViews: number;
  listingViews: number;
  contactClicks: number;
  activeListings: number;
  totalListings: number;
  pendingListings: number;
  inactiveListings: number;
  favoritesTotal: number;
  reviewsCount: number;
  rating: number;
};

export const EMPTY_BUSINESS_STATS: BusinessProfileStatsPayload = {
  followersCount: 0,
  profileViews: 0,
  listingViews: 0,
  contactClicks: 0,
  activeListings: 0,
  totalListings: 0,
  pendingListings: 0,
  inactiveListings: 0,
  favoritesTotal: 0,
  reviewsCount: 0,
  rating: 0,
};

function toNum(v: unknown): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export async function getWebBusinessStats(
  userId: number,
  periodDays: 7 | 30 | 90 = 30,
): Promise<BusinessProfileStatsPayload> {
  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile) return EMPTY_BUSINESS_STATS;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { rating: true, reviewsCount: true },
  });

  let listingStats = {
    totalListings: 0,
    activeListings: 0,
    pendingListings: 0,
    inactiveListings: 0,
    favoritesTotal: 0,
  };

  try {
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT
          COUNT(*) as "totalListings",
          COALESCE(SUM(CASE WHEN status = 'active' OR status = 'approved' THEN 1 ELSE 0 END), 0) as "activeListings",
          COALESCE(SUM(CASE
            WHEN status = 'pending_moderation'
              OR status = 'pending'
              OR "moderationStatus" = 'pending'
            THEN 1 ELSE 0 END), 0) as "pendingListings",
          COALESCE(SUM(CASE WHEN status IN ('deactivated', 'hidden', 'expired', 'sold', 'rejected') THEN 1 ELSE 0 END), 0) as "inactiveListings",
          COALESCE((
            SELECT COUNT(*)
            FROM "Favorite" f
            INNER JOIN "Listing" lf ON lf.id = f."listingId"
            WHERE lf."userId" = ?
              AND COALESCE(lf."profileType", 'personal') = 'business'
          ), 0) as "favoritesTotal"
        FROM "Listing"
        WHERE "userId" = ?
          AND COALESCE("profileType", 'personal') = 'business'`,
      userId,
      userId,
    )) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (row) {
      listingStats = {
        totalListings: toNum(row.totalListings),
        activeListings: toNum(row.activeListings),
        pendingListings: toNum(row.pendingListings),
        inactiveListings: toNum(row.inactiveListings),
        favoritesTotal: toNum(row.favoritesTotal),
      };
    }
  } catch (error) {
    console.error('[getWebBusinessStats] listing query', error);
  }

  let profileViews = 0;
  let listingViews = 0;
  let contactClicks = 0;

  try {
    const profileEntityId = String(profile.id);
    const pv = (await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) as cnt FROM "AnalyticsEvent"
       WHERE "eventName" = 'profile_view'
         AND "entityType" = 'business_profile'
         AND "entityId" = ?
         AND "createdAt" >= NOW() - (? || ' days')::interval`,
      profileEntityId,
      String(periodDays),
    )) as Array<{ cnt: unknown }>;
    profileViews = toNum(pv[0]?.cnt);

    const lv = (await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) as cnt
       FROM "AnalyticsEvent" ae
       INNER JOIN "Listing" l ON CAST(ae."entityId" AS INTEGER) = l.id
       WHERE ae."eventName" = 'listing_view'
         AND ae."entityType" = 'listing'
         AND l."userId" = ?
         AND COALESCE(l."profileType", 'personal') = 'business'
         AND ae."createdAt" >= NOW() - (? || ' days')::interval`,
      userId,
      String(periodDays),
    )) as Array<{ cnt: unknown }>;
    listingViews = toNum(lv[0]?.cnt);

    const cc = (await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) as cnt FROM "AnalyticsEvent"
       WHERE "eventName" = 'contact_seller'
         AND (
           ("entityType" = 'business_profile' AND "entityId" = ?)
           OR (
             "entityType" = 'listing'
             AND CAST("entityId" AS INTEGER) IN (
               SELECT id FROM "Listing"
               WHERE "userId" = ? AND COALESCE("profileType", 'personal') = 'business'
             )
           )
         )
         AND "createdAt" >= NOW() - (? || ' days')::interval`,
      profileEntityId,
      userId,
      String(periodDays),
    )) as Array<{ cnt: unknown }>;
    contactClicks = toNum(cc[0]?.cnt);
  } catch {
    /* AnalyticsEvent may be missing */
  }

  return {
    followersCount: profile.followersCount || 0,
    profileViews,
    listingViews,
    contactClicks,
    activeListings: listingStats.activeListings,
    totalListings: listingStats.totalListings,
    pendingListings: listingStats.pendingListings,
    inactiveListings: listingStats.inactiveListings,
    favoritesTotal: listingStats.favoritesTotal,
    reviewsCount: user?.reviewsCount ?? 0,
    rating: Number(user?.rating ?? 0),
  };
}

export type BusinessProListingRow = {
  id: number;
  title: string;
  views: number;
  favoritesCount: number;
  promotionType: string | null;
};

export type BusinessProPromotionRow = {
  id: number;
  promotionType: string;
  listingTitle: string;
  startsAt: string | null;
  endsAt: string | null;
};

export async function getWebBusinessProAnalytics(userId: number): Promise<{
  listings: BusinessProListingRow[];
  promotions: BusinessProPromotionRow[];
}> {
  const listings = await prisma.listing.findMany({
    where: {
      userId,
      profileType: 'business',
      status: { in: ['active', 'approved'] },
    },
    orderBy: [{ views: 'desc' }, { id: 'desc' }],
    take: 20,
    select: {
      id: true,
      title: true,
      views: true,
      promotionType: true,
      promotionEnds: true,
      _count: { select: { favorites: true } },
    },
  });

  await ensurePricingSourceColumn();
  const promotions = await prisma.promotionPurchase.findMany({
    where: {
      userId,
      status: { in: ['paid', 'active', 'completed'] },
    },
    orderBy: { createdAt: 'desc' },
    take: 12,
    select: {
      id: true,
      promotionType: true,
      startsAt: true,
      endsAt: true,
      listingId: true,
    },
  });

  const listingIds = promotions
    .map((row) => row.listingId)
    .filter((id): id is number => typeof id === 'number');
  const titles = listingIds.length
    ? await prisma.listing.findMany({
        where: { id: { in: listingIds } },
        select: { id: true, title: true },
      })
    : [];
  const titleById = new Map(titles.map((row) => [row.id, row.title]));

  return {
    listings: listings.map((row) => ({
      id: row.id,
      title: row.title,
      views: row.views || 0,
      favoritesCount: row._count.favorites,
      promotionType:
        row.promotionType && row.promotionEnds && row.promotionEnds > new Date()
          ? row.promotionType
          : null,
    })),
    promotions: promotions.map((row) => ({
      id: row.id,
      promotionType: row.promotionType,
      listingTitle: (row.listingId && titleById.get(row.listingId)) || '—',
      startsAt: row.startsAt ? row.startsAt.toISOString() : null,
      endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    })),
  };
}

/** Best-effort track of a business profile view from the web. */
export async function trackBusinessProfileView(profileId: number): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "AnalyticsEvent" ("eventName", "entityType", "entityId", "createdAt")
       VALUES ('profile_view', 'business_profile', ?, NOW())`,
      String(profileId),
    );
  } catch {
    /* ignore */
  }
}

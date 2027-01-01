import { prisma } from '@/lib/prisma';
import { nowSQLite } from '@/utils/dateHelpers';
import { createTransaction } from '@/utils/dbHelpers';
import {
  BUSINESS_PLANS,
  BUSINESS_PLAN_MONTHLY_CREDITS,
  BUSINESS_SUBSCRIPTION_DAYS,
  type BusinessPlanId,
  type BusinessProfileStatsPayload,
} from '@/lib/businessProfileConstants';
import type { PaymentMethod } from '@/lib/payments/paymentConstants';
import {
  parseListingDisplayConfig,
  serializeListingDisplayConfig,
  serializePortfolioItems,
  type ListingDisplayMode,
} from '@/lib/businessProfileSettings';
import {
  parseBusinessDirections,
  serializeBusinessDirections,
} from '@/lib/businessSphereConstants';
import { isPostgres, sqlBooleanIsTrue, sqlNow } from '@/lib/dbSql';
import {
  isBusinessProfileActive as isBusinessProfileActiveCore,
  isBusinessProfilePubliclyVisible,
  isPublishedFlag,
} from '@/lib/businessCabinetState';

export { parseLinkedListingIds } from '@/lib/businessProfileSettings';
export type { BusinessCabinetState } from '@/lib/businessCabinetState';
export { resolveBusinessCabinetState } from '@/lib/businessCabinetState';

export type BusinessProfileInput = {
  businessName: string;
  category: string;
  subcategory?: string | null;
  description: string;
  city: string;
  address?: string | null;
  serviceArea: string;
  serviceRadiusKm?: number | null;
  telegram?: string | null;
  phone?: string | null;
  instagram?: string | null;
  website?: string | null;
  workingHours?: string | null;
  logo?: string | null;
  coverImage?: string | null;
  plan?: BusinessPlanId | null;
  listingIds?: number[];
  listingDisplayMode?: ListingDisplayMode;
  portfolioImages?: Array<string | { url: string; description?: string }> | null;
};


export function isBusinessProfileActive(profile: {
  subscriptionStatus: string;
  subscriptionEndsAt: Date | null | undefined;
}): boolean {
  return isBusinessProfileActiveCore(profile);
}

export { isBusinessProfilePubliclyVisible };

export async function upsertBusinessProfileDraft(
  userId: number,
  data: BusinessProfileInput,
  options?: { partial?: boolean }
): Promise<number> {
  const existing = await prisma.businessProfile.findUnique({ where: { userId } });
  const partial = options?.partial ?? false;

  const pickString = (value: string | undefined | null, existingValue: string | null | undefined) => {
    const trimmed = value != null ? String(value).trim() : '';
    if (trimmed) return trimmed;
    if (partial) return existingValue ?? '';
    return trimmed;
  };

  const listingIdsJson = (() => {
    if (data.listingDisplayMode !== undefined) {
      let ids = data.listingIds ?? [];
      return serializeListingDisplayConfig(data.listingDisplayMode, ids);
    }
    if (data.listingIds !== undefined) {
      if (data.listingIds.length > 0) {
        return serializeListingDisplayConfig('manual', data.listingIds);
      }
      return existing?.linkedListingIds ?? serializeListingDisplayConfig('all', []);
    }
    return existing?.linkedListingIds ?? null;
  })();

  const payload = {
    businessName: pickString(data.businessName, existing?.businessName),
    category: pickString(data.category, existing?.category),
    subcategory:
      data.subcategory !== undefined
        ? serializeBusinessDirections(parseBusinessDirections(data.subcategory))
        : partial
          ? existing?.subcategory ?? null
          : null,
    description: pickString(data.description, existing?.description),
    city: pickString(data.city, existing?.city),
    address: data.address?.trim() || (partial ? existing?.address ?? null : null),
    serviceArea: data.serviceArea || (partial ? existing?.serviceArea ?? 'city_only' : data.serviceArea),
    serviceRadiusKm: data.serviceRadiusKm ?? (partial ? existing?.serviceRadiusKm ?? null : null),
    telegram: data.telegram?.trim() || (partial ? existing?.telegram ?? null : null),
    phone: data.phone?.trim() || (partial ? existing?.phone ?? null : null),
    instagram: data.instagram?.trim() || (partial ? existing?.instagram ?? null : null),
    website: data.website?.trim() || (partial ? existing?.website ?? null : null),
    workingHours: data.workingHours?.trim() || (partial ? existing?.workingHours ?? null : null),
    logo: data.logo !== undefined ? data.logo : existing?.logo ?? null,
    coverImage: data.coverImage !== undefined ? data.coverImage : existing?.coverImage ?? null,
    plan: data.plan !== undefined ? data.plan : existing?.plan ?? null,
    linkedListingIds: listingIdsJson,
    portfolioImages:
      data.portfolioImages !== undefined
        ? serializePortfolioItems(data.portfolioImages ?? [])
        : partial
          ? existing?.portfolioImages ?? null
          : existing?.portfolioImages ?? null,
    updatedAt: new Date(),
  };

  if (existing) {
    await prisma.businessProfile.update({
      where: { id: existing.id },
      data: payload,
    });
    return existing.id;
  }

  const created = await prisma.businessProfile.create({
    data: {
      userId,
      ...payload,
      subscriptionStatus: 'draft',
      isPublished: false,
    },
  });
  return created.id;
}

function toFinitePositiveId(value: unknown): number | null {
  if (typeof value === 'bigint') {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value.trim());
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function normalizeIdList(ids: unknown[]): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const raw of ids) {
    const id = toFinitePositiveId(raw);
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * ID оголошень Business-вітрини.
 * Ручний вибір — лише відмічені. Режим «усі» більше не забирає приватні оголошення:
 * лишаються ті, що вже позначені profileType = business.
 */
export async function resolveBusinessListingIds(
  userId: number,
  linkedListingIdsRaw: string | null | undefined
): Promise<number[]> {
  const config = parseListingDisplayConfig(linkedListingIdsRaw);
  if (config.mode === 'manual') {
    const wanted = normalizeIdList(config.ids);
    if (wanted.length === 0) return [];

    const placeholders = wanted.map(() => '?').join(',');
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT id FROM Listing
       WHERE userId = ?
         AND id IN (${placeholders})
       ORDER BY id DESC`,
      userId,
      ...wanted
    )) as Array<{ id: unknown }>;

    return normalizeIdList(rows.map((row) => row.id));
  }

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT id FROM Listing
     WHERE userId = ?
       AND COALESCE(profileType, 'personal') = 'business'
     ORDER BY id DESC`,
    userId
  )) as Array<{ id: unknown }>;

  return normalizeIdList(rows.map((row) => row.id));
}

/** Pending business listings must stay business even if missing from manual vitrine. */
async function pendingBusinessListingIds(userId: number): Promise<number[]> {
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT id FROM Listing
     WHERE userId = ?
       AND COALESCE(profileType, 'personal') = 'business'
       AND (
         status = 'pending_moderation'
         OR status = 'pending'
         OR moderationStatus = 'pending'
       )`,
    userId
  )) as Array<{ id: unknown }>;
  return normalizeIdList(rows.map((row) => row.id));
}

/** Синхронізує profileType оголошень з вибраними в Business-вітрині. */
export async function syncBusinessListingProfileTypes(userId: number): Promise<void> {
  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile || !isBusinessProfilePubliclyVisible(profile)) return;

  const config = parseListingDisplayConfig(profile.linkedListingIds);
  const ids = await resolveBusinessListingIds(userId, profile.linkedListingIds);
  // Keep in-moderation business ads in the business cabinet (count + tab).
  const pendingIds = await pendingBusinessListingIds(userId);
  const mergedIds = normalizeIdList([...ids, ...pendingIds]);

  // Прибираємо «привиди» з manual linkedListingIds (видалені / чужі id),
  // але зберігаємо pending business ids — інакше sync знімає їх у personal і tab «На перевірці» = 0.
  if (config.mode === 'manual') {
    const before = normalizeIdList(config.ids);
    const storedIds = mergedIds;
    const changed =
      before.length !== storedIds.length || before.some((id) => !storedIds.includes(id));
    if (changed) {
      await prisma.businessProfile.update({
        where: { id: profile.id },
        data: {
          linkedListingIds: serializeListingDisplayConfig('manual', storedIds),
          updatedAt: new Date(),
        },
      });
    }
  }

  await assignListingsToProfile(userId, mergedIds);
}

export type AssignListingsResult = {
  assignedBusinessIds: number[];
  forcedLockedIds: number[];
};

/**
 * Синхронізує profileType. Оголошення з активним business-промо
 * (знижка/кредит) не знімаються з business навіть якщо їх немає в ids.
 */
export async function assignListingsToProfile(
  userId: number,
  businessListingIds: number[],
  opts?: { respectPromoLocks?: boolean }
): Promise<AssignListingsResult> {
  const respectLocks = opts?.respectPromoLocks !== false;
  let ids = normalizeIdList(businessListingIds);
  let forcedLockedIds: number[] = [];

  if (respectLocks) {
    const { mergeBusinessIdsWithPromoLocks } = await import(
      '@/lib/business/businessPersonalRules'
    );
    const merged = await mergeBusinessIdsWithPromoLocks(userId, ids);
    ids = merged.finalBusinessIds;
    forcedLockedIds = merged.forcedLockedIds;
  }

  const nowStr = nowSQLite();
  const trueLit = isPostgres() ? 'true' : '1';

  try {
    const { ensureListingApiRawColumns } = await import('@/lib/prisma');
    await ensureListingApiRawColumns();
  } catch {
    // column ensure is best-effort
  }

  if (ids.length === 0) {
    await prisma.$executeRawUnsafe(
      `UPDATE Listing
       SET profileType = 'personal', updatedAt = ?
       WHERE userId = ? AND COALESCE(profileType, 'personal') <> 'personal'`,
      nowStr,
      userId
    );
    return { assignedBusinessIds: [], forcedLockedIds };
  }

  const placeholders = ids.map(() => '?').join(',');
  try {
    await prisma.$executeRawUnsafe(
      `UPDATE Listing
       SET profileType = CASE WHEN id IN (${placeholders}) THEN 'business' ELSE 'personal' END,
           movedFromPersonal = CASE
             WHEN id IN (${placeholders})
               AND COALESCE(profileType, 'personal') = 'personal'
             THEN ${trueLit}
             ELSE COALESCE(movedFromPersonal, ${isPostgres() ? 'false' : '0'})
           END,
           updatedAt = ?
       WHERE userId = ?`,
      ...ids,
      ...ids,
      nowStr,
      userId
    );
  } catch {
    await prisma.$executeRawUnsafe(
      `UPDATE Listing
       SET profileType = CASE WHEN id IN (${placeholders}) THEN 'business' ELSE 'personal' END,
           updatedAt = ?
       WHERE userId = ?`,
      ...ids,
      nowStr,
      userId
    );
  }
  return { assignedBusinessIds: ids, forcedLockedIds };
}

/** Позначає нове оголошення як business і додає його до вітрини, якщо підписка активна. */
export async function linkListingToBusinessIfAllowed(
  userId: number,
  listingId: number
): Promise<boolean> {
  if (!listingId) return false;

  await expireBusinessProfileIfNeeded(userId);
  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile || !isBusinessProfilePubliclyVisible(profile)) return false;

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { userId: true },
  });
  if (!listing || listing.userId !== userId) return false;

  const nowStr = nowSQLite();
  await prisma.$executeRawUnsafe(
    `UPDATE Listing SET profileType = 'business', updatedAt = ? WHERE id = ? AND userId = ?`,
    nowStr,
    listingId,
    userId
  );

  const config = parseListingDisplayConfig(profile.linkedListingIds);
  // Режим «усі» вже покриває нове оголошення — не переписуємо linkedListingIds у manual-масив.
  if (config.mode === 'all') {
    return true;
  }

  if (!config.ids.includes(listingId)) {
    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: {
        linkedListingIds: serializeListingDisplayConfig('manual', [...config.ids, listingId]),
        updatedAt: new Date(),
      },
    });
  }

  return true;
}

/**
 * Soft-pause: ховає публічну сторінку. Без сліпого demote усіх оголошень —
 * перенос у personal робить deactivate API за вибором користувача;
 * locked (business-промо) лишаються business.
 */
export async function pauseBusinessProfile(
  userId: number,
  businessProfileId: number,
  opts?: { moveListingIdsToPersonal?: number[] }
): Promise<{ movedToPersonal: number[]; forcedLockedIds: number[] }> {
  const moveIds = normalizeIdList(opts?.moveListingIdsToPersonal ?? []);

  const currentBusiness = (await prisma.$queryRawUnsafe(
    `SELECT id FROM Listing
     WHERE userId = ? AND COALESCE(profileType, 'personal') = 'business'`,
    userId
  )) as Array<{ id: unknown }>;
  const currentIds = normalizeIdList(currentBusiness.map((row) => Number(row.id)));

  // Залишаємо на business: (поточні − обрані до переносу) ∪ locked
  const keepDesired = currentIds.filter((id) => !moveIds.includes(id));
  const result = await assignListingsToProfile(userId, keepDesired, {
    respectPromoLocks: true,
  });

  await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      isPublished: false,
      updatedAt: new Date(),
    },
  });

  const movedToPersonal = currentIds.filter(
    (id) =>
      !result.assignedBusinessIds.includes(id) && !result.forcedLockedIds.includes(id)
  );

  return {
    movedToPersonal,
    forcedLockedIds: result.forcedLockedIds,
  };
}

/** Повторна публікація після паузи — дані профілю вже на місці. */
export async function republishBusinessProfile(
  userId: number,
  businessProfileId: number
): Promise<'approved' | 'pending'> {
  const previous = await prisma.businessProfile.findUnique({
    where: { id: businessProfileId },
    select: { isPublished: true, subscriptionStatus: true, moderationStatus: true },
  });
  const { publishOrModerateBusinessProfile } = await import('@/lib/business/businessModeration');
  return publishOrModerateBusinessProfile({
    userId,
    businessProfileId,
    previous,
  });
}

/**
 * Кінець PRO → безкоштовний Business.
 * Оголошення та активні промо зберігаються; обнуляються лише кредити PRO.
 * @see app/lib/business/businessPersonalRules.ts
 */
export async function downgradeProToFreeBusiness(
  userId: number,
  businessProfileId: number,
  endedAt?: Date | null
): Promise<void> {
  const now = new Date();
  // Preserve intentional pause: never force-republish on PRO → free.
  const existing = await prisma.businessProfile.findUnique({
    where: { id: businessProfileId },
    select: { isPublished: true },
  });
  const keepPublished = isPublishedFlag(existing?.isPublished);

  await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      plan: 'business',
      subscriptionStatus: 'active',
      subscriptionEndsAt: endedAt ?? null,
      subscriptionAutoRenew: true,
      isPublished: keepPublished,
      highlightCreditsRemaining: 0,
      topCreditsRemaining: 0,
      updatedAt: now,
    },
  });

  await prisma.businessSubscriptionPurchase.updateMany({
    where: {
      businessProfileId,
      status: 'active',
    },
    data: {
      status: 'expired',
    },
  });

  await syncBusinessListingProfileTypes(userId);

  void notifyBusinessProEnded(userId, endedAt ?? null);
}

async function notifyBusinessProEnded(userId: number, endedAt: Date | null): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { telegramId: true },
    });
    const telegramId = user?.telegramId;
    if (telegramId == null) return;
    const { sendBusinessProEndedNotification } = await import('@/lib/telegram/telegramNotifications');
    await sendBusinessProEndedNotification(String(telegramId), endedAt);
  } catch (error) {
    console.error('[business] PRO ended notification failed', error);
  }
}

export async function deactivateBusinessProfile(
  userId: number,
  businessProfileId: number
): Promise<void> {
  const now = new Date();
  await assignListingsToProfile(userId, []);

  await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      subscriptionStatus: 'expired',
      isPublished: false,
      highlightCreditsRemaining: 0,
      topCreditsRemaining: 0,
      updatedAt: now,
    },
  });

  await prisma.businessSubscriptionPurchase.updateMany({
    where: {
      businessProfileId,
      status: 'active',
    },
    data: {
      status: 'expired',
    },
  });
}

async function expireEndedProSubscription(
  userId: number,
  profile: { id: number; subscriptionEndsAt?: Date | null }
): Promise<void> {
  await downgradeProToFreeBusiness(userId, profile.id, profile.subscriptionEndsAt ?? null);
}

export async function expireDueBusinessSubscriptions(limit = 200): Promise<number> {
  const now = new Date();
  const due = await prisma.businessProfile.findMany({
    where: {
      subscriptionStatus: 'active',
      plan: 'business_pro',
      subscriptionEndsAt: { lt: now },
    },
    take: limit,
    select: { id: true, userId: true, subscriptionEndsAt: true },
  });

  for (const profile of due) {
    await expireEndedProSubscription(profile.userId, profile);
  }

  return due.length;
}

/**
 * Free Business: полагодити legacy expired після PRO.
 * Не чіпаємо unpublished (пауза / hard deactivate) і не форсимо isPublished=true.
 */
export async function repairFreeBusinessProfileIfNeeded(userId: number): Promise<void> {
  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile?.businessName?.trim()) return;

  const plan = (profile.plan || 'business').toLowerCase();
  const endedAt = profile.subscriptionEndsAt;
  const proEnded = Boolean(endedAt && endedAt <= new Date());

  if (plan === 'business_pro') {
    if (proEnded || profile.subscriptionStatus === 'expired') {
      await downgradeProToFreeBusiness(userId, profile.id, endedAt);
    }
    return;
  }

  // Пауза (active + unpublished) або hard deactivate (expired + unpublished) — не чіпаємо.
  if (!isPublishedFlag(profile.isPublished)) return;
  if (profile.subscriptionStatus === 'active') return;

  // Published, але застряг у expired/draft — лише відновлюємо статус кабінету, без зміни паузи.
  await prisma.businessProfile.update({
    where: { id: profile.id },
    data: {
      plan: 'business',
      subscriptionStatus: 'active',
      highlightCreditsRemaining: 0,
      topCreditsRemaining: 0,
      updatedAt: new Date(),
    },
  });
  await syncBusinessListingProfileTypes(userId);
}

/** Free Business: відновити active перед пошуком (legacy / після PRO). Без force-publish пауз. */
export async function repairStaleFreeBusinessProfilesForSearch(limit = 80): Promise<void> {
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT userId FROM BusinessProfile
     WHERE TRIM(COALESCE(businessName, '')) != ''
       AND ${sqlBooleanIsTrue('isPublished')}
       AND (
         subscriptionStatus != 'active'
         OR (
           LOWER(COALESCE(plan, 'business')) = 'business_pro'
           AND subscriptionEndsAt IS NOT NULL
           AND subscriptionEndsAt <= ${sqlNow()}
         )
       )
     LIMIT ?`,
    limit
  )) as Array<{ userId: unknown }>;

  for (const row of rows) {
    const uid = toFinitePositiveId(row.userId);
    if (uid != null) {
      await repairFreeBusinessProfileIfNeeded(uid);
    }
  }
}

export async function expireBusinessProfileIfNeeded(userId: number): Promise<void> {
  await repairFreeBusinessProfileIfNeeded(userId);

  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile) return;
  if (profile.subscriptionEndsAt && profile.subscriptionEndsAt <= new Date() && profile.plan === 'business_pro') {
    await expireEndedProSubscription(userId, profile);
  }
}

export async function activateBusinessSubscription(
  userId: number,
  businessProfileId: number,
  plan: BusinessPlanId,
  listingIds: number[] = []
): Promise<void> {
  const profile = await prisma.businessProfile.findUnique({ where: { id: businessProfileId } });
  const config = parseListingDisplayConfig(profile?.linkedListingIds);
  const explicitIds = normalizeIdList(listingIds);
  const idsToAssign =
    explicitIds.length > 0
      ? explicitIds
      : await resolveBusinessListingIds(userId, profile?.linkedListingIds);

  const credits = BUSINESS_PLAN_MONTHLY_CREDITS[plan];
  const now = new Date();
  const isFreePlan = BUSINESS_PLANS[plan].price <= 0;
  const endsAt = new Date(now);
  if (!isFreePlan) {
    endsAt.setDate(endsAt.getDate() + BUSINESS_SUBSCRIPTION_DAYS);
  }

  const linkedListingIds =
    explicitIds.length > 0
      ? serializeListingDisplayConfig('manual', explicitIds)
      : profile?.linkedListingIds && config.mode === 'manual'
        ? profile.linkedListingIds
        : serializeListingDisplayConfig('all', []);

  const previous = profile
    ? {
        isPublished: profile.isPublished,
        subscriptionStatus: profile.subscriptionStatus,
        moderationStatus: profile.moderationStatus,
      }
    : null;

  await prisma.businessProfile.update({
    where: { id: businessProfileId },
    data: {
      plan,
      subscriptionStatus: 'active',
      subscriptionEndsAt: isFreePlan ? null : endsAt,
      ...(isFreePlan ? {} : { subscriptionAutoRenew: true }),
      linkedListingIds,
      highlightCreditsRemaining: credits.highlight,
      topCreditsRemaining: credits.top,
      updatedAt: now,
    },
  });

  const { publishOrModerateBusinessProfile } = await import('@/lib/business/businessModeration');
  await publishOrModerateBusinessProfile({
    userId,
    businessProfileId,
    previous,
  });
}

export async function processBusinessSubscriptionFromBalance(
  userId: number,
  currentBalance: number,
  plan: BusinessPlanId
): Promise<{ newBalance: number; price: number }> {
  const price = BUSINESS_PLANS[plan].price;
  const balanceBefore = Number(currentBalance);

  if (price <= 0) {
    return { newBalance: balanceBefore, price: 0 };
  }

  if (!Number.isFinite(balanceBefore) || balanceBefore + 0.001 < price) {
    throw new Error('Insufficient balance');
  }

  const nowStr = nowSQLite();

  await prisma.$executeRawUnsafe(
    `UPDATE User SET balance = balance - ?, updatedAt = ? WHERE id = ? AND balance >= ?`,
    price,
    nowStr,
    userId,
    price
  );

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT balance FROM User WHERE id = ?`,
    userId
  )) as Array<{ balance: number | string }>;

  if (rows.length === 0) {
    throw new Error('User not found');
  }

  const newBalance = Number(rows[0].balance);
  if (!Number.isFinite(newBalance) || balanceBefore - newBalance + 0.001 < price) {
    throw new Error('Insufficient balance');
  }

  await createTransaction({
    userId,
    type: 'payment',
    amount: price,
    currency: 'EUR',
    status: 'completed',
    description: `TradeGround Business: ${plan}`,
  });

  return { newBalance, price };
}

export async function createBusinessSubscriptionRecord(
  userId: number,
  businessProfileId: number,
  plan: BusinessPlanId,
  paymentMethod: PaymentMethod,
  status: string,
  invoiceId?: string | null,
  metadata?: Record<string, unknown> | null
): Promise<number> {
  const price = BUSINESS_PLANS[plan].price;
  const now = new Date();
  const endsAt = new Date(now);
  endsAt.setDate(endsAt.getDate() + BUSINESS_SUBSCRIPTION_DAYS);

  const record = await prisma.businessSubscriptionPurchase.create({
    data: {
      userId,
      businessProfileId,
      plan,
      price,
      paymentMethod,
      status,
      invoiceId: invoiceId || null,
      metadata: metadata ? JSON.stringify(metadata) : null,
      startsAt: status === 'active' ? now : null,
      endsAt: status === 'active' ? endsAt : null,
    },
  });

  return record.id;
}

export async function getPublicBusinessProfileByTelegramId(telegramId: string) {
  const trimmed = telegramId.trim();
  if (!trimmed) return null;

  const users = (await prisma.$queryRawUnsafe(
    `SELECT id, username, createdAt, rating, reviewsCount FROM User WHERE CAST(telegramId AS TEXT) = ?`,
    trimmed
  )) as Array<{
    id: number;
    username: string | null;
    createdAt: Date | string;
    rating: number | null;
    reviewsCount: number | null;
  }>;

  const user = users[0];
  if (!user) return null;

  const { ensureBusinessProfileConsistency } = await import(
    '@/lib/business/businessProfileConsistency'
  );
  const { profile, isPublic } = await ensureBusinessProfileConsistency(user.id);

  if (!profile || !isPublic) {
    return null;
  }

  const vitrineIds = await resolveBusinessListingIds(user.id, profile.linkedListingIds);
  const config = parseListingDisplayConfig(profile.linkedListingIds);
  let activeListingsCount = 0;
  if (config.mode === 'all') {
    activeListingsCount = Number(
      (
        (await prisma.$queryRawUnsafe(
          `SELECT COUNT(*) as cnt FROM Listing WHERE userId = ? AND status = 'active' AND COALESCE(profileType, 'personal') = 'business'`,
          user.id
        )) as Array<{ cnt: bigint | number | string }>
      )[0]?.cnt ?? 0
    );
  } else if (vitrineIds.length > 0) {
    activeListingsCount = Number(
      (
        (await prisma.$queryRawUnsafe(
          `SELECT COUNT(*) as cnt FROM Listing WHERE userId = ? AND id IN (${vitrineIds.map(() => '?').join(',')}) AND status = 'active' AND COALESCE(profileType, 'personal') = 'business'`,
          user.id,
          ...vitrineIds
        )) as Array<{ cnt: bigint | number | string }>
      )[0]?.cnt ?? 0
    );
  }

  return {
    profile,
    user,
    listingIds: vitrineIds,
    activeListingsCount,
  };
}

export function formatBusinessMemberSince(dateInput: Date | string, lang: 'uk' | 'ru'): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 30) {
    return lang === 'ru' ? `${Math.max(days, 1)} дн.` : `${Math.max(days, 1)} дн.`;
  }
  const months = Math.floor(days / 30);
  if (months < 12) {
    return lang === 'ru' ? `${months} мес.` : `${months} міс.`;
  }
  const years = Math.floor(months / 12);
  return lang === 'ru' ? `${years} г.` : `${years} р.`;
}

export function formatBusinessTelegramSince(dateInput: Date | string): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const y = date.getFullYear();
  return `${m}.${y}`;
}

export async function resolveListingBusinessDisplay(
  userId: number,
  listingId: number,
  lang: 'uk' | 'ru' = 'uk'
): Promise<{
  profileType: 'personal' | 'business';
  businessSeller: Awaited<ReturnType<typeof getBusinessSellerSummaryForUser>>;
}> {
  await syncBusinessListingProfileTypes(userId);

  const row = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { profileType: true },
  });
  const profileType = row?.profileType === 'business' ? 'business' : 'personal';
  const businessSeller =
    profileType === 'business' ? await getBusinessSellerSummaryForUser(userId, lang) : null;
  return { profileType, businessSeller };
}

export async function getBusinessSellerSummaryForUser(
  userId: number,
  lang: 'uk' | 'ru' = 'uk'
) {
  await expireBusinessProfileIfNeeded(userId);

  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile || !isBusinessProfilePubliclyVisible(profile)) return null;

  const users = (await prisma.$queryRawUnsafe(
    `SELECT CAST(telegramId AS TEXT) as telegramId, username, createdAt, rating, reviewsCount FROM User WHERE id = ?`,
    userId
  )) as Array<{
    telegramId: string;
    username: string | null;
    createdAt: Date | string;
    rating: number | null;
    reviewsCount: number | null;
  }>;

  const user = users[0];
  if (!user) return null;

  await syncBusinessListingProfileTypes(userId);
  const vitrineIds = await resolveBusinessListingIds(userId, profile.linkedListingIds);
  const config = parseListingDisplayConfig(profile.linkedListingIds);
  let activeListingsCount = 0;
  if (config.mode === 'all') {
    activeListingsCount = Number(
      (
        (await prisma.$queryRawUnsafe(
          `SELECT COUNT(*) as cnt FROM Listing WHERE userId = ? AND status = 'active' AND COALESCE(profileType, 'personal') = 'business'`,
          userId
        )) as Array<{ cnt: bigint | number | string }>
      )[0]?.cnt ?? 0
    );
  } else if (vitrineIds.length > 0) {
    activeListingsCount = Number(
      (
        (await prisma.$queryRawUnsafe(
          `SELECT COUNT(*) as cnt FROM Listing WHERE userId = ? AND id IN (${vitrineIds.map(() => '?').join(',')}) AND status = 'active' AND COALESCE(profileType, 'personal') = 'business'`,
          userId,
          ...vitrineIds
        )) as Array<{ cnt: bigint | number | string }>
      )[0]?.cnt ?? 0
    );
  }

  return {
    businessName: profile.businessName,
    logo: profile.logo,
    category: profile.category,
    city: profile.city,
    activeListingsCount: activeListingsCount,
    followersCount: profile.followersCount,
    memberSince: formatBusinessMemberSince(user.createdAt, lang),
    telegramSince: formatBusinessTelegramSince(user.createdAt),
    rating: Number(user.rating) || 0,
    reviewsCount: Number(user.reviewsCount) || 0,
    plan: profile.plan,
    telegram: profile.telegram,
    phone: profile.phone,
    instagram: profile.instagram,
    website: profile.website,
    sellerTelegramId: String(user.telegramId),
    sellerUsername: user.username,
  };
}

const BUSINESS_EXTRA_PROMOTION_DISCOUNT: Record<BusinessPlanId, number> = {
  business: 0.1,
  business_pro: 0.2,
};

export type BusinessPromotionPricing =
  | { kind: 'credit'; creditType: 'highlight' | 'top'; price: 0; basePrice: number }
  | {
      kind: 'paid';
      price: number;
      basePrice: number;
      discounted: boolean;
      discountPercent: number | null;
    };

/** Ціна просування з урахуванням Business-кредитів або знижки тарифу.
 * Знижка/кредити лише для оголошень Business-профілю, не для особистих. */
export async function resolveBusinessPromotionPricing(
  userId: number,
  promotionType: 'highlighted' | 'top_category' | 'vip',
  options?: {
    listingId?: number | null;
    /** Коли оголошення ще не створене (флоу публікації). */
    listingProfileType?: 'personal' | 'business' | null;
  }
): Promise<BusinessPromotionPricing | null> {
  const { PROMOTION_PRICES } = await import('@/lib/payments/paymentConstants');
  const basePrice = PROMOTION_PRICES[promotionType]?.price;
  if (basePrice == null) return null;

  let isBusinessListing = false;
  const listingId = options?.listingId;
  if (listingId != null && Number.isFinite(listingId) && listingId > 0) {
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT COALESCE(profileType, 'personal') as profileType
       FROM Listing WHERE id = ? AND userId = ? LIMIT 1`,
      listingId,
      userId
    )) as Array<{ profileType: string }>;
    isBusinessListing = rows[0]?.profileType === 'business';
  } else if (options?.listingProfileType === 'business') {
    isBusinessListing = true;
  }

  if (!isBusinessListing) return null;

  await expireBusinessProfileIfNeeded(userId);
  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile || !isBusinessProfileActive(profile)) return null;

  if (promotionType === 'highlighted' && profile.highlightCreditsRemaining > 0) {
    return { kind: 'credit', creditType: 'highlight', price: 0, basePrice };
  }
  if (promotionType === 'top_category' && profile.topCreditsRemaining > 0) {
    return { kind: 'credit', creditType: 'top', price: 0, basePrice };
  }

  const plan = (profile.plan || 'business').toLowerCase() as BusinessPlanId;
  if (plan in BUSINESS_EXTRA_PROMOTION_DISCOUNT) {
    const discount = BUSINESS_EXTRA_PROMOTION_DISCOUNT[plan];
    const price = Math.round(basePrice * (1 - discount) * 100) / 100;
    if (price < basePrice) {
      return {
        kind: 'paid',
        price,
        basePrice,
        discounted: true,
        discountPercent: Math.round(discount * 100),
      };
    }
  }

  return { kind: 'paid', price: basePrice, basePrice, discounted: false, discountPercent: null };
}

export async function consumeBusinessPromotionCredit(
  userId: number,
  creditType: 'highlight' | 'top'
): Promise<boolean> {
  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile || !isBusinessProfileActive(profile)) return false;

  if (creditType === 'highlight') {
    if (profile.highlightCreditsRemaining <= 0) return false;
    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: {
        highlightCreditsRemaining: { decrement: 1 },
        updatedAt: new Date(),
      },
    });
    return true;
  }

  if (profile.topCreditsRemaining <= 0) return false;
  await prisma.businessProfile.update({
    where: { id: profile.id },
    data: {
      topCreditsRemaining: { decrement: 1 },
      updatedAt: new Date(),
    },
  });
  return true;
}

export type { BusinessProfileStatsPayload };

async function queryBusinessVitrineListingStats(
  userId: number
): Promise<{
  totalListings: bigint | number;
  activeListings: bigint | number;
  pendingListings: bigint | number;
  inactiveListings: bigint | number;
  favoritesTotal: bigint | number | null;
}> {
  const empty = {
    totalListings: 0,
    activeListings: 0,
    pendingListings: 0,
    inactiveListings: 0,
    favoritesTotal: 0,
  };

  const { rawQuery } = await import('@/lib/dbSql');

  const row = (
    await rawQuery<Array<Record<string, unknown>>>(
      prisma,
      `SELECT
          COUNT(*) as "totalListings",
          COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) as "activeListings",
          COALESCE(SUM(CASE
            WHEN status = 'pending_moderation'
              OR status = 'pending'
              OR moderationStatus = 'pending'
            THEN 1 ELSE 0 END), 0) as "pendingListings",
          COALESCE(SUM(CASE WHEN status IN ('deactivated', 'hidden', 'expired', 'sold', 'rejected') THEN 1 ELSE 0 END), 0) as "inactiveListings",
          COALESCE((
            SELECT COUNT(*)
            FROM Favorite f
            INNER JOIN Listing lf ON lf.id = f.listingId
            WHERE lf.userId = ?
              AND COALESCE(lf.profileType, 'personal') = 'business'
          ), 0) as "favoritesTotal"
        FROM Listing
        WHERE userId = ?
          AND COALESCE(profileType, 'personal') = 'business'`,
      [userId, userId]
    )
  )[0];

  const read = (key: string) => {
    if (!row) return 0;
    const raw = row[key] ?? row[key.toLowerCase()];
    const n = Number(raw ?? 0);
    return Number.isFinite(n) ? n : 0;
  };

  return {
    totalListings: read('totalListings'),
    activeListings: read('activeListings'),
    pendingListings: read('pendingListings'),
    inactiveListings: read('inactiveListings'),
    favoritesTotal: read('favoritesTotal'),
  };
}

export async function getBusinessProfileStatsForUserId(
  userId: number
): Promise<BusinessProfileStatsPayload | null> {
  const { rawQuery } = await import('@/lib/dbSql');
  const { isPostgres, sqlNowMinusDays } = await import('@/lib/dbSql');

  const profile = await prisma.businessProfile.findUnique({ where: { userId } });
  if (!profile) return null;

  await syncBusinessListingProfileTypes(userId);

  const sinceExpr = sqlNowMinusDays(30);
  const analyticsSinceFilter = isPostgres()
    ? `createdAt >= ${sinceExpr}`
    : `datetime(createdAt) >= ${sinceExpr}`;
  const analyticsAeSinceFilter = isPostgres()
    ? `ae.createdAt >= ${sinceExpr}`
    : `datetime(ae.createdAt) >= ${sinceExpr}`;

  let listingStats: {
    totalListings: bigint | number;
    activeListings: bigint | number;
    pendingListings: bigint | number;
    inactiveListings: bigint | number;
    favoritesTotal: bigint | number | null;
  } | undefined;

  try {
    listingStats = await queryBusinessVitrineListingStats(userId);
  } catch (error) {
    console.error('[BusinessProfile stats] listing query failed', error);
  }

  const profileEntityId = String(profile.id);

  let profileViews = 0;
  let profileContacts = 0;
  let listingContacts = 0;
  let listingViews30d = 0;

  try {
    const { ensureAnalyticsEventTable } = await import('@/lib/analytics/analyticsStore');
    await ensureAnalyticsEventTable();

    profileViews = Number(
      (
        await rawQuery<Array<{ cnt: bigint | number }>>(
          prisma,
          `SELECT COUNT(*) as cnt
            FROM AnalyticsEvent
            WHERE eventName = 'profile_view'
              AND entityType = 'business_profile'
              AND entityId = ?
              AND ${analyticsSinceFilter}`,
          [profileEntityId]
        )
      )[0]?.cnt ?? 0
    );

    profileContacts = Number(
      (
        await rawQuery<Array<{ cnt: bigint | number }>>(
          prisma,
          `SELECT COUNT(*) as cnt
            FROM AnalyticsEvent
            WHERE eventName = 'contact_seller'
              AND entityType = 'business_profile'
              AND entityId = ?
              AND ${analyticsSinceFilter}`,
          [profileEntityId]
        )
      )[0]?.cnt ?? 0
    );

    listingContacts = Number(
      (
        await rawQuery<Array<{ cnt: bigint | number }>>(
          prisma,
          `SELECT COUNT(*) as cnt
            FROM AnalyticsEvent ae
            INNER JOIN Listing l ON CAST(ae.entityId AS INTEGER) = l.id
            WHERE ae.eventName = 'contact_seller'
              AND ae.entityType = 'listing'
              AND l.userId = ?
              AND COALESCE(l.profileType, 'personal') = 'business'
              AND ${analyticsAeSinceFilter}`,
          [userId]
        )
      )[0]?.cnt ?? 0
    );

    listingViews30d = Number(
      (
        await rawQuery<Array<{ cnt: bigint | number }>>(
          prisma,
          `SELECT COUNT(*) as cnt
            FROM AnalyticsEvent ae
            INNER JOIN Listing l ON CAST(ae.entityId AS INTEGER) = l.id
            WHERE ae.eventName = 'listing_view'
              AND ae.entityType = 'listing'
              AND l.userId = ?
              AND COALESCE(l.profileType, 'personal') = 'business'
              AND ${analyticsAeSinceFilter}`,
          [userId]
        )
      )[0]?.cnt ?? 0
    );
  } catch {
    // analytics table may be unavailable
  }

  const toNum = (v: bigint | number | null | undefined) => Number(v ?? 0);

  return {
    followersCount: profile.followersCount,
    profileViews,
    listingViews: listingViews30d,
    contactClicks: profileContacts + listingContacts,
    activeListings: toNum(listingStats?.activeListings),
    totalListings: toNum(listingStats?.totalListings),
    pendingListings: toNum(listingStats?.pendingListings),
    inactiveListings: toNum(listingStats?.inactiveListings),
    favoritesTotal: toNum(listingStats?.favoritesTotal),
  };
}

export type BusinessContactChannel = 'telegram' | 'phone' | 'instagram' | 'website';

const BUSINESS_CONTACT_CHANNELS: BusinessContactChannel[] = [
  'telegram',
  'phone',
  'instagram',
  'website',
];

function emptyContactChannelCounts(): Record<BusinessContactChannel, number> {
  return { telegram: 0, phone: 0, instagram: 0, website: 0 };
}

function parseBusinessContactChannel(metadata: string | null): BusinessContactChannel | null {
  if (!metadata) return null;
  try {
    const meta = JSON.parse(metadata) as { channel?: string };
    const ch = meta.channel;
    if (ch && (BUSINESS_CONTACT_CHANNELS as string[]).includes(ch)) {
      return ch as BusinessContactChannel;
    }
  } catch {
    // ignore invalid json
  }
  return null;
}

/** Кліки по контактах на публічному Business-профілі (contact_seller + metadata.channel). */
export async function getBusinessProfileContactChannelStats(
  profileEntityId: string,
  periodDays: number
): Promise<{
  current: Record<BusinessContactChannel, number>;
  previous: Record<BusinessContactChannel, number>;
}> {
  const result = {
    current: emptyContactChannelCounts(),
    previous: emptyContactChannelCounts(),
  };
  const { rawQuery, isPostgres } = await import('@/lib/dbSql');
  const sinceCurrent = isPostgres()
    ? `createdAt >= NOW() - INTERVAL '${periodDays} days'`
    : `datetime(createdAt) >= datetime('now', '-${periodDays} days')`;
  const sincePrevious = isPostgres()
    ? `createdAt >= NOW() - INTERVAL '${periodDays * 2} days' AND createdAt < NOW() - INTERVAL '${periodDays} days'`
    : `datetime(createdAt) >= datetime('now', '-${periodDays * 2} days') AND datetime(createdAt) < datetime('now', '-${periodDays} days')`;

  try {
    const { ensureAnalyticsEventTable } = await import('@/lib/analytics/analyticsStore');
    await ensureAnalyticsEventTable();

    for (const bucket of ['current', 'previous'] as const) {
      const timeFilter = bucket === 'current' ? sinceCurrent : sincePrevious;
      const rows = await rawQuery<Array<{ metadata: string | null }>>(
        prisma,
        `SELECT metadata FROM AnalyticsEvent
          WHERE eventName = 'contact_seller'
            AND entityType = 'business_profile'
            AND entityId = ?
            AND ${timeFilter}`,
        [profileEntityId]
      );
      for (const row of rows) {
        const channel = parseBusinessContactChannel(row.metadata);
        if (channel) result[bucket][channel] += 1;
      }
    }
  } catch {
    // analytics table may be unavailable
  }

  return result;
}

export function businessMetricPctChange(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

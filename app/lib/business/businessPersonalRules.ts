/**
 * Канонічні правила Business ↔ особистий профіль.
 *
 * 1. Перенос оголошень: Налаштування Business → Оголошення (personal ↔ business).
 * 2. Кінець PRO → безкоштовний Business: оголошення й активні промо зберігаються;
 *    губляться лише доп. функції PRO (кредити, 20% → 10%).
 * 3. Деактивація (пауза) Business: діалог з переносом unlocked оголошень у personal;
 *    профіль можна знову увімкнути без втрати даних.
 * 4. Знижка/кредити просування — лише для оголошень з profileType=business.
 * 5. Промо за повною ціною (особистий / catalog) — вільний перенос між профілями.
 * 6. Промо зі знижкою Business або кредитом підписки — не можна перенести в personal,
 *    поки промо активне (endsAt у майбутньому, status active/paid/completed).
 */

import { prisma, ensurePromotionPurchaseTable } from '@/lib/prisma';
import { sqlDatetimeCompare } from '@/lib/dbSql';

export type PromotionPricingSource = 'catalog' | 'business_discount' | 'business_credit';

export const BUSINESS_PROMO_LOCK_SOURCES: ReadonlySet<PromotionPricingSource> = new Set([
  'business_discount',
  'business_credit',
]);

export function isBusinessSourcedPricing(
  source: string | null | undefined
): source is 'business_discount' | 'business_credit' {
  return source === 'business_discount' || source === 'business_credit';
}

export function pricingSourceFromBusinessQuote(
  kind: 'credit' | 'paid' | null | undefined,
  discounted?: boolean
): PromotionPricingSource {
  if (kind === 'credit') return 'business_credit';
  if (kind === 'paid' && discounted) return 'business_discount';
  return 'catalog';
}

export type BusinessPromotionLock = {
  listingId: number;
  promotionType: string;
  pricingSource: PromotionPricingSource;
  endsAt: Date | string | null;
};

function normalizeListingIds(ids: Iterable<number>): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const raw of ids) {
    const id = Number(raw);
    if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Активні business-sourced промо, що блокують перенос listing → personal. */
export async function listActiveBusinessPromotionLocks(
  listingIds: number[]
): Promise<BusinessPromotionLock[]> {
  const ids = normalizeListingIds(listingIds);
  if (ids.length === 0) return [];

  await ensurePromotionPurchaseTable();

  const placeholders = ids.map(() => '?').join(',');
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT listingId, promotionType, endsAt,
              COALESCE(pricingSource, 'catalog') as pricingSource
       FROM PromotionPurchase
       WHERE listingId IN (${placeholders})
         AND status IN ('active', 'paid', 'completed')
         AND (endsAt IS NULL OR ${sqlDatetimeCompare('endsAt')})`,
      ...ids
    )) as Array<{
      listingId: number | bigint | string | null;
      promotionType: string;
      endsAt: Date | string | null;
      pricingSource: string | null;
    }>;

    const locks: BusinessPromotionLock[] = [];
    for (const row of rows) {
      const listingId = Number(row.listingId);
      if (!Number.isFinite(listingId) || listingId <= 0) continue;
      if (!isBusinessSourcedPricing(row.pricingSource)) continue;
      locks.push({
        listingId,
        promotionType: String(row.promotionType || ''),
        pricingSource: row.pricingSource,
        endsAt: row.endsAt ?? null,
      });
    }
    return locks;
  } catch (err) {
    // Колонки pricingSource ще немає — не блокуємо (legacy = catalog).
    const msg = err instanceof Error ? err.message : String(err);
    if (/pricingSource/i.test(msg)) return [];
    console.error('[businessPersonalRules] listActiveBusinessPromotionLocks', err);
    return [];
  }
}

export async function listingHasActiveBusinessPromotionLock(
  listingId: number
): Promise<boolean> {
  const locks = await listActiveBusinessPromotionLocks([listingId]);
  return locks.some((lock) => lock.listingId === listingId);
}

export async function getLockedListingIdSet(
  listingIds: number[]
): Promise<Set<number>> {
  const locks = await listActiveBusinessPromotionLocks(listingIds);
  return new Set(locks.map((lock) => lock.listingId));
}

export type MoveToPersonalCheck =
  | { ok: true }
  | { ok: false; reason: 'business_promo_lock'; lock: BusinessPromotionLock };

export async function assertCanMoveListingToPersonal(
  listingId: number
): Promise<MoveToPersonalCheck> {
  const locks = await listActiveBusinessPromotionLocks([listingId]);
  const lock = locks.find((row) => row.listingId === listingId);
  if (lock) return { ok: false, reason: 'business_promo_lock', lock };
  return { ok: true };
}

/** Зі списку кандидатів на personal лишає лише ті, що не заблоковані business-промо. */
export async function filterListingsMovableToPersonal(
  listingIds: number[]
): Promise<{ movable: number[]; locked: number[]; locks: BusinessPromotionLock[] }> {
  const ids = normalizeListingIds(listingIds);
  const locks = await listActiveBusinessPromotionLocks(ids);
  const lockedSet = new Set(locks.map((lock) => lock.listingId));
  return {
    movable: ids.filter((id) => !lockedSet.has(id)),
    locked: ids.filter((id) => lockedSet.has(id)),
    locks,
  };
}

/**
 * При demote / assign: business ids, які треба залишити business через активне промо.
 * `desiredBusinessIds` — те, що власник хоче лишити на Business.
 * Повертає фінальний набір business ids (desired ∪ locked-not-in-desired).
 */
export async function mergeBusinessIdsWithPromoLocks(
  userId: number,
  desiredBusinessIds: number[]
): Promise<{ finalBusinessIds: number[]; forcedLockedIds: number[] }> {
  const desired = normalizeListingIds(desiredBusinessIds);

  const currentBusiness = (await prisma.$queryRawUnsafe(
    `SELECT id FROM Listing
     WHERE userId = ?
       AND COALESCE(profileType, 'personal') = 'business'`,
    userId
  )) as Array<{ id: unknown }>;

  const currentIds = normalizeListingIds(
    currentBusiness.map((row) => Number(row.id))
  );
  const wouldDemote = currentIds.filter((id) => !desired.includes(id));
  if (wouldDemote.length === 0) {
    return { finalBusinessIds: desired, forcedLockedIds: [] };
  }

  const { locked } = await filterListingsMovableToPersonal(wouldDemote);
  if (locked.length === 0) {
    return { finalBusinessIds: desired, forcedLockedIds: [] };
  }

  const finalSet = new Set([...desired, ...locked]);
  return {
    finalBusinessIds: Array.from(finalSet),
    forcedLockedIds: locked,
  };
}

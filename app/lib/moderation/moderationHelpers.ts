import { prisma, ensurePromotionPurchaseTable } from '@/lib/prisma';
import { sendListingApprovedNotification, sendListingRejectedNotification } from '@/lib/telegram/telegramNotifications';
import { enqueueCityDigestListing } from '@/lib/city/cityDigestQueue';
import { getSystemSetting, createTransaction } from '@/utils/dbHelpers';
import { toSQLiteDate, addDays, nowSQLite } from '@/utils/dateHelpers';
import { parseDbDate } from '@/utils/parseDbDate';
import { deleteSafePublicFile } from '@/lib/server/safePublicFs';
import { invalidateHomeActivityCache } from '@/lib/stats/homeActivityCache';

interface ListingWithUser {
  id: number;
  userId: number;
  title: string;
  telegramId: string;
  hasUsedFreeAd: boolean;
  listingPackagesBalance: number;
  balance: number;
  [key: string]: any;
}

/**
 * Отримує оголошення з інформацією про користувача
 */
export async function getListingWithUser(listingId: number): Promise<ListingWithUser | null> {
  const result = await prisma.$queryRawUnsafe(
    `SELECT l.*, 
            CAST(u.telegramId AS TEXT) as telegramId, 
            u.hasUsedFreeAd, 
            u.listingPackagesBalance, 
            u.balance
     FROM Listing l
     JOIN User u ON l.userId = u.id
     WHERE l.id = ?`,
    listingId
  ) as any[];

  if (result.length === 0) {
    return null;
  }

  const listing = result[0];
  // Конвертуємо hasUsedFreeAd з INTEGER (0/1) в boolean
  listing.hasUsedFreeAd = Boolean(listing.hasUsedFreeAd);
  
  return listing;
}

/** Чи потрібна нова дата публікації (реактивація після expired/rejected/deactivated). */
export function shouldResetPublicationDate(listing: {
  publishedAt?: string | Date | null;
  expiresAt?: string | Date | null;
  status?: string | null;
  moderationStatus?: string | null;
}): boolean {
  const status = (listing.status || '').toLowerCase();
  const mod = (listing.moderationStatus || '').toLowerCase();
  if (['expired', 'rejected', 'deactivated', 'sold', 'hidden'].includes(status)) {
    return true;
  }
  if (['expired', 'rejected'].includes(mod)) {
    return true;
  }
  const published = listing.publishedAt ? parseDbDate(listing.publishedAt) : null;
  if (status === 'pending_moderation' || mod === 'pending') {
    return !published;
  }
  if (published && published.getTime() < addDays(new Date(), -30).getTime()) {
    return true;
  }
  const expires = listing.expiresAt ? parseDbDate(listing.expiresAt) : null;
  if (expires && expires.getTime() <= Date.now()) {
    return true;
  }
  return false;
}

/** Дати публікації/закінчення після схвалення модерації. */
export function getPublicationTimestampsForApproval(listing: {
  publishedAt?: string | Date | null;
  expiresAt?: string | Date | null;
  status?: string | null;
  moderationStatus?: string | null;
}): { publishedAt: string; expiresAt: string } {
  const now = new Date();
  if (shouldResetPublicationDate(listing)) {
    return {
      publishedAt: nowSQLite(),
      expiresAt: toSQLiteDate(addDays(now, 30)),
    };
  }
  return {
    publishedAt: preservedDbTimestamp(listing.publishedAt, nowSQLite),
    expiresAt: preservedDbTimestamp(listing.expiresAt, () => toSQLiteDate(addDays(now, 30))),
  };
}

/** Зберігає дату першої публікації при повторному схваленні після редагування. */
export function preservedDbTimestamp(
  existing: string | Date | null | undefined,
  fallback: () => string
): string {
  if (existing != null && String(existing).trim() !== '') {
    const parsed = parseDbDate(existing);
    if (parsed) return toSQLiteDate(parsed);
    return String(existing).trim();
  }
  return fallback();
}

/**
 * Схвалює оголошення
 */
export async function approveListing(listing: ListingWithUser): Promise<void> {
  await ensurePromotionPurchaseTable();
  const nowStr = nowSQLite();
  const { publishedAt: publishedAtStr, expiresAt: expiresAtStr } =
    getPublicationTimestampsForApproval({
      publishedAt: listing.publishedAt,
      expiresAt: listing.expiresAt,
      status: listing.status,
      moderationStatus: listing.moderationStatus,
    });
  
  // moderationStatus is NOT NULL in Postgres — use 'approved', never NULL
  await prisma.$executeRawUnsafe(
    `UPDATE Listing 
     SET status = 'active',
         moderationStatus = 'approved',
         rejectionReason = NULL,
         publishedAt = ?,
         moderatedAt = ?,
         expiresAt = ?,
         updatedAt = ?
     WHERE id = ?`,
    publishedAtStr,
    nowStr,
    expiresAtStr,
    nowStr,
    listing.id
  );

  invalidateHomeActivityCache();

  // Активуємо куплену рекламу (перевіряємо статус 'pending' або 'paid')
  const promotionResult = await prisma.$queryRawUnsafe(
    `SELECT id, promotionType, duration FROM PromotionPurchase 
     WHERE listingId = ? AND status IN ('pending', 'paid')
     ORDER BY id DESC`,
    listing.id
  ) as Array<{ id: number; promotionType: string; duration: number }>;

  if (promotionResult.length > 0) {
    // Активуємо всі pending/paid реклами
    const activeTypes: string[] = [];
    let latestEndsAt: Date | null = null;
    
    for (const promo of promotionResult) {
      // Розраховуємо дату закінчення промо
      const promoEndsAt = new Date();
      promoEndsAt.setDate(promoEndsAt.getDate() + promo.duration);
      const promoEndsAtStr = toSQLiteDate(promoEndsAt);
      
      // Активуємо промо
      const nowISO = new Date().toISOString();
      await prisma.$executeRawUnsafe(
        `UPDATE PromotionPurchase 
         SET status = 'active',
             startsAt = ?,
             endsAt = ?
         WHERE id = ?`,
        nowISO,
        promoEndsAtStr,
        promo.id
      );
      
      activeTypes.push(promo.promotionType);
      if (!latestEndsAt || promoEndsAt > latestEndsAt) {
        latestEndsAt = promoEndsAt;
      }
    }
    
    // Формуємо комбінований тип реклами
    let combinedType: string;
    if (activeTypes.includes('highlighted') && activeTypes.includes('top_category')) {
      combinedType = 'highlighted,top_category';
    } else if (activeTypes.includes('vip')) {
      combinedType = 'vip';
    } else if (activeTypes.includes('top_category')) {
      combinedType = 'top_category';
    } else if (activeTypes.includes('highlighted')) {
      combinedType = 'highlighted';
    } else {
      combinedType = activeTypes[0] || '';
    }
    
    // Оновлюємо Listing з promotionType та promotionEnds
    if (latestEndsAt) {
      const latestEndsAtStr = toSQLiteDate(latestEndsAt);
      await prisma.$executeRawUnsafe(
        `UPDATE Listing 
         SET promotionType = ?, 
             promotionEnds = ?, 
             updatedAt = ? 
         WHERE id = ?`,
        combinedType,
        latestEndsAtStr,
        nowStr,
        listing.id
      );
      
      console.log(`[approveListing] Promotions activated: ${combinedType} for listing ${listing.id}`);
    }
  }

  const expiresAtDate = parseDbDate(expiresAtStr) ?? addDays(new Date(), 30);

  if (listing.telegramId) {
    await sendListingApprovedNotification(
      listing.telegramId,
      listing.title,
      listing.id,
      expiresAtDate
    ).catch((err) => {
      console.error('[approveListing] Failed to send Telegram notification:', err);
    });
  }

  void enqueueCityDigestListing(listing.id).catch((err) => {
    console.error('[approveListing] City digest enqueue:', err);
  });

  void import('@/lib/search/searchSubscriptionNotifications')
    .then(({ notifySearchSubscribersOfNewMarketplaceListing }) =>
      notifySearchSubscribersOfNewMarketplaceListing({
        listingId: listing.id,
        userId: listing.userId,
        title: listing.title,
        description: listing.description || '',
        location: listing.location || '',
        profileType: listing.profileType,
      })
    )
    .catch((err) => {
      console.error('[approveListing] Search subscription notify:', err);
    });

  void import('@/lib/business/businessFollowNotifications')
    .then(({ notifyBusinessFollowersOfNewListing }) =>
      notifyBusinessFollowersOfNewListing({
        listingId: listing.id,
        userId: listing.userId,
        title: listing.title,
        profileType: listing.profileType,
        status: 'active',
        price: listing.price,
        currency: listing.currency,
        isFree: listing.isFree,
        location: listing.location,
      })
    )
    .catch((err) => {
      console.error('[approveListing] Business follow notify:', err);
    });

  // Дубль у Telegram-канали: послуги / нерухомість / робота / подія
  try {
    const { publishMarketplaceListingToChannels } = await import(
      '@/lib/moderation/publishMarketplaceToChannels'
    );
    const channelResult = await publishMarketplaceListingToChannels({
      id: listing.id,
      title: listing.title,
      description: listing.description,
      price: listing.price,
      currency: listing.currency,
      category: listing.category,
      subcategory: listing.subcategory,
      condition: listing.condition,
      location: listing.location,
      images: listing.images,
      isFree: listing.isFree,
    });
    console.log(
      `[approveListing] Channel duplicate listing ${listing.id}: mode=${channelResult.mode} messageId=${channelResult.messageId}`
    );
  } catch (channelErr) {
    console.error('[approveListing] Channel duplicate failed:', channelErr);
  }

  // Реферальна винагорода (не блокує approve; потрібен абсолютний URL у Node)
  if (listing.telegramId) {
    const base =
      process.env.WEBAPP_URL ||
      process.env.NEXT_PUBLIC_WEBAPP_URL ||
      process.env.NEXT_PUBLIC_BASE_URL ||
      '';
    if (base) {
      fetch(`${base.replace(/\/$/, '')}/api/referral/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telegramId: listing.telegramId.toString() }),
      }).catch((error) => {
        console.error('[approveListing] Error checking referral reward:', error);
      });
    }
  }
}

/**
 * Повертає пакет оголошення користувачу
 */
async function refundListingPackage(
  userId: number, 
  listingId: number, 
  title: string, 
  reason: string
): Promise<void> {
  const nowStr = nowSQLite();
  
  await prisma.$executeRawUnsafe(
    `UPDATE User 
     SET listingPackagesBalance = listingPackagesBalance + 1,
         updatedAt = ?
     WHERE id = ?`,
    nowStr,
    userId
  );

  await createTransaction({
    userId,
    type: 'refund',
    amount: 0,
    currency: 'EUR',
    status: 'completed',
    description: `Повернення пакету: оголошення "${title}" відхилено модератором`,
    metadata: { listingId, reason },
  });
}

/**
 * Видаляє фотографії оголошення з диска
 */
async function deleteListingImages(images: string | string[]): Promise<void> {
  try {
    let imageArray: string[] = [];
    if (typeof images === 'string') {
      const trimmed = images.trim();
      if (trimmed) {
        const looksLikeJson = trimmed.startsWith('[') || trimmed.startsWith('{');
        if (looksLikeJson) {
          try {
            const parsed = JSON.parse(trimmed);
            imageArray = Array.isArray(parsed) ? parsed : (typeof parsed === 'string' ? [parsed] : []);
          } catch (e) {
            console.error('[deleteListingImages] Failed to parse images JSON:', e);
            imageArray = [trimmed];
          }
        } else {
          imageArray = [trimmed];
        }
      }
    } else if (Array.isArray(images)) {
      imageArray = images;
    }
    
    if (!Array.isArray(imageArray) || imageArray.length === 0) {
      return;
    }

    for (const imagePath of imageArray) {
      try {
        const deleted = await deleteSafePublicFile(imagePath);
        if (deleted) {
          console.log(`[deleteListingImages] Deleted image: ${imagePath}`);
        }
      } catch (err) {
        console.error(`[deleteListingImages] Failed to delete image ${imagePath}:`, err);
      }
    }
  } catch (err) {
    console.error('[deleteListingImages] Error parsing images:', err);
  }
}

/**
 * Повертає кошти за рекламу
 */
async function refundPromotions(listingId: number, userId: number, reason: string): Promise<{ refunded: boolean; totalAmount: number }> {
  // Спочатку перевіряємо всі промоції для цього оголошення (для діагностики)
  const allPromotions = await prisma.$queryRawUnsafe(
    `SELECT id, price, promotionType, paymentMethod, status FROM PromotionPurchase
     WHERE listingId = ?`,
    listingId
  ) as Array<{ id: number; price: number; promotionType: string; paymentMethod: string; status: string }>;
  
  console.log(`[refundPromotions] All promotions for listing ${listingId}:`, allPromotions);
  
  // Шукаємо промоції, які ще не були повернуті (pending, paid, active, completed)
  // Виключаємо вже повернуті (refunded) та скасовані (cancelled)
  // 'completed' - статус для оплати з балансу
  const promotions = await prisma.$queryRawUnsafe(
    `SELECT id, price, promotionType, paymentMethod FROM PromotionPurchase
     WHERE listingId = ? AND status IN ('pending', 'paid', 'active', 'completed')`,
    listingId
  ) as Array<{ id: number; price: number; promotionType: string; paymentMethod: string }>;

  console.log(`[refundPromotions] Promotions to refund for listing ${listingId}:`, promotions.length, promotions);

  if (promotions.length === 0) {
    console.log(`[refundPromotions] No promotions to refund for listing ${listingId}. All promotions:`, allPromotions.map(p => ({ id: p.id, status: p.status, paymentMethod: p.paymentMethod })));
    return { refunded: false, totalAmount: 0 };
  }

  const nowStr = nowSQLite();
  let refundedAny = false;
  let totalRefunded = 0;

  for (const promo of promotions) {
    // Повертаємо кошти тільки якщо оплата була з балансу
    // Якщо оплата була через direct (Monobank), кошти не повертаємо на баланс
    if (promo.paymentMethod === 'balance') {
      // Повертаємо кошти на баланс
      await prisma.$executeRawUnsafe(
        `UPDATE User 
         SET balance = balance + ?,
             updatedAt = ?
         WHERE id = ?`,
        promo.price,
        nowStr,
        userId
      );

      // Створюємо транзакцію
      await createTransaction({
        userId,
        type: 'refund',
        amount: promo.price,
        currency: 'EUR',
        status: 'completed',
        description: 'Повернення коштів за рекламу (оголошення відхилено)',
        metadata: { listingId, promotionType: promo.promotionType, reason },
      });

      totalRefunded += promo.price;
      console.log(`[refundPromotions] Refunded ${promo.price} EUR to balance for promotion ${promo.id} (listing ${listingId})`);
      refundedAny = true;
    } else {
      console.log(`[refundPromotions] Promotion ${promo.id} paid via ${promo.paymentMethod}, no balance refund needed`);
    }

    // Оновлюємо статус реклами на 'refunded' незалежно від способу оплати
    await prisma.$executeRawUnsafe(
      `UPDATE PromotionPurchase 
       SET status = 'refunded'
       WHERE id = ?`,
      promo.id
    );
  }

  return { refunded: refundedAny, totalAmount: totalRefunded };
}

/**
 * Відхиляє оголошення, повертає кошти та встановлює статус 'rejected'
 * Оголошення залишається в системі для можливості редагування
 */
export async function rejectListing(
  listing: ListingWithUser, 
  reason: string,
  moderatedBy?: number
): Promise<{ refundedPackage: boolean; refundedPromotions: boolean; promotionRefundAmount: number }> {
  await ensurePromotionPurchaseTable();
  const nowStr = nowSQLite();
  
  // Перевіряємо чи платні оголошення увімкнені
  const paidListingsEnabled = await getSystemSetting('paidListingsEnabled', false);

  let refundedPackage = false;
  let refundedPromotions = false;
  let promotionRefundAmount = 0;

  // Повертаємо пакет якщо це було платне оголошення
  // Якщо hasUsedFreeAd = true, значить користувач вже використав безкоштовне оголошення
  // і це оголошення створене через платний пакет
  // Конвертуємо hasUsedFreeAd в boolean на випадок якщо прийшло як число
  const hasUsedFreeAd = Boolean(listing.hasUsedFreeAd);
  
  if (paidListingsEnabled && hasUsedFreeAd) {
    await refundListingPackage(listing.userId, listing.id, listing.title, reason);
    refundedPackage = true;
    console.log(`[rejectListing] Package refunded for listing ${listing.id}, user ${listing.userId}, hasUsedFreeAd: ${hasUsedFreeAd}`);
  } else if (!paidListingsEnabled) {
    console.log(`[rejectListing] Paid listings disabled, no package refund needed for listing ${listing.id}`);
  } else if (!hasUsedFreeAd) {
    console.log(`[rejectListing] First free listing (hasUsedFreeAd: ${hasUsedFreeAd}), no package refund needed for listing ${listing.id}`);
  }

  // Повертаємо кошти за рекламу (тільки якщо оплачено з балансу)
  console.log(`[rejectListing] Starting refund promotions for listing ${listing.id}, user ${listing.userId}`);
  const promotionRefund = await refundPromotions(listing.id, listing.userId, reason);
  refundedPromotions = promotionRefund.refunded;
  promotionRefundAmount = promotionRefund.totalAmount;
  console.log(`[rejectListing] Promotion refund result:`, { refunded: refundedPromotions, amount: promotionRefundAmount });

  // Оновлюємо статус оголошення на 'rejected' замість видалення
  // Це дозволяє користувачу редагувати оголошення та повторно подати на модерацію
  await prisma.$executeRawUnsafe(
    `UPDATE Listing 
     SET status = 'rejected',
         moderationStatus = 'rejected',
         rejectionReason = ?,
         moderatedAt = ?,
         moderatedBy = ?,
         updatedAt = ?
     WHERE id = ?`,
    reason,
    nowStr,
    moderatedBy || null,
    nowStr,
    listing.id
  );

  // Allow business-follow notify again after edit + re-approve.
  void import('@/lib/business/businessFollowNotifications')
    .then(({ releaseBusinessFollowNotify }) => releaseBusinessFollowNotify(listing.id))
    .catch((err) => {
      console.error('[rejectListing] release business-follow claim:', err);
    });

  if (listing.telegramId) {
    await sendListingRejectedNotification(
      listing.telegramId,
      listing.title,
      reason,
      {
        refundedPackage,
        refundedPromotions,
        promotionRefundAmount: promotionRefundAmount || 0,
      }
    ).catch((err) => {
      console.error('[rejectListing] Failed to send Telegram notification:', err);
    });
  }

  console.log(`[rejectListing] Listing ${listing.id} rejected (status set to 'rejected'). User can edit and resubmit.`);

  return { refundedPackage, refundedPromotions, promotionRefundAmount };
}

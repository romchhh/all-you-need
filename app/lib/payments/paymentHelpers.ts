import { prisma, ensurePromotionPurchaseTable } from '@/lib/prisma';
import { nowSQLite } from '@/utils/dateHelpers';
import { createTransaction } from '@/utils/dbHelpers';
import { sqlDatetimeCompare } from '@/lib/dbSql';
import { 
  PACKAGE_PRICES, 
  PROMOTION_PRICES, 
  isValidPackageType,
  isValidPromotionType
} from './paymentConstants';
import type { 
  PackageType, 
  PromotionType, 
  PaymentMethod
} from './paymentConstants';
import type { PromotionPricingSource } from '@/lib/business/businessPersonalRules';

// Re-export for backward compatibility
export { 
  PACKAGE_PRICES, 
  PROMOTION_PRICES, 
  isValidPackageType,
  isValidPromotionType
};

export type {
  PackageType,
  PromotionType,
  PaymentMethod
};

/**
 * Обробляє оплату пакету оголошень з балансу
 */
export async function processPackagePurchaseFromBalance(
  userId: number,
  currentBalance: number,
  currentPackagesBalance: number,
  packageType: PackageType
): Promise<{ newBalance: number; newPackagesBalance: number }> {
  const packageInfo = PACKAGE_PRICES[packageType];

  if (currentBalance < packageInfo.price) {
    throw new Error('Insufficient balance');
  }

  const nowStr = nowSQLite();
  const newBalance = currentBalance - packageInfo.price;
  const newPackagesBalance = currentPackagesBalance + packageInfo.count;

  // Оновлюємо баланс користувача
  await prisma.$executeRawUnsafe(
    `UPDATE User 
     SET balance = ?, 
         listingPackagesBalance = ?, 
         updatedAt = ?
     WHERE id = ?`,
    newBalance,
    newPackagesBalance,
    nowStr,
    userId
  );

  // Створюємо транзакцію
  await createTransaction({
    userId,
    type: 'payment',
    amount: packageInfo.price,
    currency: 'EUR',
    status: 'completed',
    description: `Покупка пакету: ${packageInfo.count} оголошень`,
  });

  return { newBalance, newPackagesBalance };
}

/**
 * Оновлює Listing після запису рядка в PromotionPurchase (оплата або адмін-нарахування).
 */
export async function applyPromotionPurchaseToListing(
  listingId: number,
  promotionType: PromotionType,
  endsAt: Date,
  nowStr: string
): Promise<void> {
  await ensurePromotionPurchaseTable();
  const listing = await prisma.$queryRawUnsafe(
    `SELECT status FROM Listing WHERE id = ?`,
    listingId
  ) as Array<{ status: string }>;

  const currentStatus = listing[0]?.status;

  if (currentStatus !== 'active' && currentStatus !== 'pending_moderation') {
    const activePromos = await prisma.$queryRawUnsafe(
      `SELECT promotionType FROM PromotionPurchase 
       WHERE listingId = ? 
         AND status IN ('active', 'paid', 'completed')
         AND (endsAt IS NULL OR ${sqlDatetimeCompare('endsAt')})`,
      listingId
    ) as Array<{ promotionType: string }>;

    const activeTypes = activePromos.map(p => p.promotionType);
    let combinedType: string = promotionType;

    if ((promotionType === 'highlighted' && activeTypes.includes('top_category')) ||
        (promotionType === 'top_category' && activeTypes.includes('highlighted'))) {
      combinedType = 'highlighted,top_category';
    }

    if (currentStatus === 'rejected') {
      await prisma.$executeRawUnsafe(
        `UPDATE Listing SET 
          promotionType = ?, 
          promotionEnds = ?, 
          status = 'pending_moderation',
          moderationStatus = 'pending',
          rejectionReason = NULL,
          updatedAt = ? 
        WHERE id = ?`,
        combinedType,
        endsAt.toISOString(),
        nowStr,
        listingId
      );
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE Listing SET 
          promotionType = ?, 
          promotionEnds = ?, 
          status = 'pending_moderation',
          moderationStatus = 'pending',
          updatedAt = ? 
        WHERE id = ?`,
        combinedType,
        endsAt.toISOString(),
        nowStr,
        listingId
      );
    }

    try {
      const { submitListingToModeration } = await import('@/lib/listings/helpers');
      void submitListingToModeration(listingId, currentStatus === 'rejected').catch((error) => {
        console.error('[applyPromotionPurchaseToListing] Error sending listing to moderation:', error);
      });
    } catch (error) {
      console.error('[applyPromotionPurchaseToListing] Error sending listing to moderation:', error);
    }
  } else {
    const activePromos = await prisma.$queryRawUnsafe(
      `SELECT promotionType FROM PromotionPurchase 
       WHERE listingId = ? 
         AND status IN ('active', 'paid', 'completed')
         AND (endsAt IS NULL OR ${sqlDatetimeCompare('endsAt')})`,
      listingId
    ) as Array<{ promotionType: string }>;

    const activeTypes = activePromos.map(p => p.promotionType);

    if ((promotionType === 'highlighted' && activeTypes.includes('top_category')) ||
        (promotionType === 'top_category' && activeTypes.includes('highlighted'))) {
      const combinedType = activeTypes.includes('highlighted') && activeTypes.includes('top_category')
        ? 'highlighted,top_category'
        : (activeTypes.includes('highlighted') ? 'highlighted' : 'top_category');

      const allEndsAt = await prisma.$queryRawUnsafe(
        `SELECT endsAt FROM PromotionPurchase 
         WHERE listingId = ? 
           AND status IN ('active', 'paid', 'completed')
           AND (endsAt IS NULL OR ${sqlDatetimeCompare('endsAt')})
         ORDER BY endsAt DESC LIMIT 1`,
        listingId
      ) as Array<{ endsAt: string | null }>;

      const latestEndsAt = allEndsAt.length > 0 && allEndsAt[0].endsAt
        ? allEndsAt[0].endsAt
        : endsAt.toISOString();

      await prisma.$executeRawUnsafe(
        `UPDATE Listing SET promotionType = ?, promotionEnds = ?, updatedAt = ? WHERE id = ?`,
        combinedType,
        latestEndsAt,
        nowStr,
        listingId
      );
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE Listing SET promotionType = ?, promotionEnds = ?, updatedAt = ? WHERE id = ?`,
        promotionType,
        endsAt.toISOString(),
        nowStr,
        listingId
      );
    }
  }
}

/**
 * Безкоштовне нарахування реклами з адмін-панелі (без списання балансу).
 */
export async function grantAdminPromotionForListing(
  listingUserId: number,
  listingId: number,
  promotionType: PromotionType,
  durationDays?: number
): Promise<{ promotionEnds: Date; durationDays: number }> {
  const promotionInfo = PROMOTION_PRICES[promotionType];
  const days =
    durationDays !== undefined
      ? Math.min(90, Math.max(1, Math.floor(durationDays)))
      : promotionInfo.duration;
  const nowStr = nowSQLite();
  const endsAt = new Date();
  endsAt.setDate(endsAt.getDate() + days);
  const startsIso = new Date().toISOString();
  const endsIso = endsAt.toISOString();

  await prisma.$executeRawUnsafe(
    `INSERT INTO PromotionPurchase (userId, listingId, promotionType, price, duration, paymentMethod, status, pricingSource, startsAt, endsAt, createdAt)
     VALUES (?, ?, ?, 0, ?, 'admin', 'completed', 'catalog', ?, ?, CURRENT_TIMESTAMP)`,
    listingUserId,
    listingId,
    promotionType,
    days,
    startsIso,
    endsIso
  );

  await applyPromotionPurchaseToListing(listingId, promotionType, endsAt, nowStr);
  return { promotionEnds: endsAt, durationDays: days };
}

/**
 * Обробляє оплату реклами з балансу
 */
export async function processPromotionPurchaseFromBalance(
  userId: number,
  currentBalance: number,
  promotionType: PromotionType,
  listingId?: number,
  priceOverride?: number,
  pricingSource: PromotionPricingSource = 'catalog'
): Promise<{ newBalance: number; promotionEnds: Date }> {
  const promotionInfo = PROMOTION_PRICES[promotionType];
  const price = priceOverride ?? promotionInfo.price;
  const priceOverridePricingSource = pricingSource;
  const balanceBefore = Number(currentBalance);

  if (price > 0 && (!Number.isFinite(balanceBefore) || balanceBefore < price)) {
    throw new Error('Insufficient balance');
  }

  const nowStr = nowSQLite();
  const endsAt = new Date();
  endsAt.setDate(endsAt.getDate() + promotionInfo.duration);

  let newBalance = balanceBefore;

  try {
    if (price > 0) {
      await prisma.$executeRawUnsafe(
        `UPDATE User SET balance = balance - ?, updatedAt = ? WHERE id = ? AND balance >= ?`,
        price,
        nowStr,
        userId,
        price
      );
    }

    const rows = await prisma.$queryRawUnsafe(
      `SELECT balance FROM User WHERE id = ?`,
      userId
    ) as Array<{ balance: number | string }>;

    if (rows.length === 0) {
      throw new Error('User not found');
    }

    newBalance = Number(rows[0].balance);
    if (price > 0 && (!Number.isFinite(newBalance) || balanceBefore - newBalance + 0.001 < price)) {
      throw new Error('Insufficient balance');
    }

    if (price > 0) {
      await createTransaction({
        userId,
        type: 'payment',
        amount: price,
        currency: 'EUR',
        status: 'completed',
        description: `Реклама: ${promotionType}`,
      });
    }

    await createPromotionPurchaseRecord(
      userId,
      promotionType,
      'balance',
      listingId || undefined,
      'completed',
      undefined,
      {
        price,
        pricingSource: priceOverridePricingSource,
      }
    );

    if (listingId) {
      await applyPromotionPurchaseToListing(listingId, promotionType, endsAt, nowStr);
    }

    return { newBalance, promotionEnds: endsAt };
  } catch (error) {
    if (price > 0 && Number.isFinite(newBalance) && balanceBefore - newBalance + 0.001 >= price) {
      try {
        await prisma.$executeRawUnsafe(
          `UPDATE User SET balance = balance + ?, updatedAt = ? WHERE id = ?`,
          price,
          nowStr,
          userId
        );
      } catch (refundError) {
        console.error('[processPromotionPurchaseFromBalance] Failed to refund balance:', refundError);
      }
    }
    throw error;
  }
}

/**
 * Створює запис про покупку пакету
 */
export async function createPackagePurchaseRecord(
  userId: number,
  packageType: PackageType,
  paymentMethod: PaymentMethod,
  status: 'pending' | 'completed' = 'completed',
  invoiceId?: string
): Promise<void> {
  const packageInfo = PACKAGE_PRICES[packageType];
  const expiresAt = new Date();
  expiresAt.setFullYear(expiresAt.getFullYear() + 1); // Діє 1 рік

  if (invoiceId) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO ListingPackagePurchase (userId, packageType, listingsCount, price, paymentMethod, status, expiresAt, invoiceId, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      packageType,
      packageInfo.count,
      packageInfo.price,
      paymentMethod,
      status,
      expiresAt.toISOString().replace('T', ' ').substring(0, 19),
      invoiceId
    );
  } else {
    await prisma.$executeRawUnsafe(
      `INSERT INTO ListingPackagePurchase (userId, packageType, listingsCount, price, paymentMethod, status, expiresAt, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      packageType,
      packageInfo.count,
      packageInfo.price,
      paymentMethod,
      status,
      expiresAt.toISOString().replace('T', ' ').substring(0, 19)
    );
  }
}

/**
 * Створює запис про покупку реклами
 */
export async function createPromotionPurchaseRecord(
  userId: number,
  promotionType: PromotionType,
  paymentMethod: PaymentMethod,
  listingId?: number,
  status: 'pending' | 'completed' = 'pending',
  invoiceId?: string,
  opts?: {
    price?: number;
    pricingSource?: PromotionPricingSource;
  }
): Promise<void> {
  await ensurePromotionPurchaseTable();
  const promotionInfo = PROMOTION_PRICES[promotionType];
  const now = new Date();
  const endsAt = new Date();
  endsAt.setDate(endsAt.getDate() + promotionInfo.duration);
  const price =
    opts?.price != null && Number.isFinite(opts.price) ? Number(opts.price) : promotionInfo.price;
  const pricingSource = opts?.pricingSource || 'catalog';

  // Якщо є invoiceId, додаємо його до запиту
  if (invoiceId) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO PromotionPurchase (userId, listingId, promotionType, price, duration, paymentMethod, status, invoiceId, pricingSource, startsAt, endsAt, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      listingId || null,
      promotionType,
      price,
      promotionInfo.duration,
      paymentMethod,
      status,
      invoiceId,
      pricingSource,
      now.toISOString(),
      endsAt.toISOString()
    );
  } else {
    await prisma.$executeRawUnsafe(
      `INSERT INTO PromotionPurchase (userId, listingId, promotionType, price, duration, paymentMethod, status, pricingSource, startsAt, endsAt, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      listingId || null,
      promotionType,
      price,
      promotionInfo.duration,
      paymentMethod,
      status,
      pricingSource,
      now.toISOString(),
      endsAt.toISOString()
    );
  }
}

/**
 * Генерує унікальний ID інвойсу
 */
export function generateInvoiceId(prefix: string, userId: number): string {
  return `${prefix}_${Date.now()}_${userId}`;
}

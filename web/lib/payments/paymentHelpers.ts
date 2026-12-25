import { ensurePricingSourceColumn, prisma } from '@/lib/prisma';
import {
  PACKAGE_PRICES,
  PROMOTION_PRICES,
  type PackageType,
  type PaymentMethod,
  type PromotionType,
} from './paymentConstants';

function nowIso() {
  return new Date().toISOString();
}

async function createTransaction(opts: {
  userId: number;
  type: string;
  amount: number;
  description: string;
}) {
  const now = new Date();
  await prisma.$executeRawUnsafe(
    `INSERT INTO "Transaction" ("userId", type, amount, currency, "paymentMethod", status, description, "createdAt", "completedAt")
     VALUES (?, ?, ?, 'EUR', 'balance', 'completed', ?, ?, ?)`,
    opts.userId,
    opts.type,
    opts.amount,
    opts.description,
    now,
    now,
  );
}

export async function processPackagePurchaseFromBalance(
  userId: number,
  currentBalance: number,
  currentPackagesBalance: number,
  packageType: PackageType,
): Promise<{ newBalance: number; newPackagesBalance: number }> {
  const packageInfo = PACKAGE_PRICES[packageType];
  if (currentBalance < packageInfo.price) {
    throw new Error('Insufficient balance');
  }

  const now = nowIso();
  const updated = await prisma.$executeRawUnsafe(
    `UPDATE "User"
     SET balance = balance - ?,
         "listingPackagesBalance" = "listingPackagesBalance" + ?,
         "updatedAt" = ?
     WHERE id = ? AND balance >= ?`,
    packageInfo.price,
    packageInfo.count,
    now,
    userId,
    packageInfo.price,
  );
  if (!updated) throw new Error('Insufficient balance');

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT balance, "listingPackagesBalance" FROM "User" WHERE id = ?`,
    userId,
  )) as Array<{ balance: number; listingPackagesBalance: number }>;

  await createTransaction({
    userId,
    type: 'payment',
    amount: packageInfo.price,
    description: `Покупка пакету: ${packageInfo.count} оголошень`,
  });

  return {
    newBalance: Number(rows[0]?.balance ?? currentBalance - packageInfo.price),
    newPackagesBalance: Number(
      rows[0]?.listingPackagesBalance ?? currentPackagesBalance + packageInfo.count,
    ),
  };
}

export async function createPackagePurchaseRecord(
  userId: number,
  packageType: PackageType,
  paymentMethod: PaymentMethod,
  status: 'pending' | 'completed' = 'completed',
  invoiceId?: string,
): Promise<void> {
  const packageInfo = PACKAGE_PRICES[packageType];
  const expiresAt = new Date();
  expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  const expiresStr = expiresAt.toISOString().replace('T', ' ').substring(0, 19);
  const paidAt = status === 'completed' ? new Date() : null;

  if (invoiceId) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "ListingPackagePurchase" ("userId", "packageType", "listingsCount", price, "paymentMethod", status, "expiresAt", "invoiceId", "paidAt", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      packageType,
      packageInfo.count,
      packageInfo.price,
      paymentMethod,
      status,
      expiresStr,
      invoiceId,
      paidAt,
    );
  } else {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "ListingPackagePurchase" ("userId", "packageType", "listingsCount", price, "paymentMethod", status, "expiresAt", "paidAt", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      packageType,
      packageInfo.count,
      packageInfo.price,
      paymentMethod,
      status,
      expiresStr,
      paidAt,
    );
  }
}

export async function applyPromotionPurchaseToListing(
  listingId: number,
  promotionType: PromotionType,
  endsAt: Date,
): Promise<void> {
  const now = nowIso();
  const listing = (await prisma.$queryRawUnsafe(
    `SELECT status FROM "Listing" WHERE id = ?`,
    listingId,
  )) as Array<{ status: string }>;
  const currentStatus = listing[0]?.status;
  if (!currentStatus) return;

  if (currentStatus === 'active' || currentStatus === 'approved' || currentStatus === 'pending_moderation') {
    await prisma.$executeRawUnsafe(
      `UPDATE "Listing" SET "promotionType" = ?, "promotionEnds" = ?, "updatedAt" = ? WHERE id = ?`,
      promotionType,
      endsAt.toISOString(),
      now,
      listingId,
    );
    return;
  }

  // Reactivated / inactive → pending_moderation + promo
  await prisma.$executeRawUnsafe(
    `UPDATE "Listing" SET
      "promotionType" = ?,
      "promotionEnds" = ?,
      status = 'pending_moderation',
      "moderationStatus" = 'pending',
      "rejectionReason" = NULL,
      "updatedAt" = ?
     WHERE id = ?`,
    promotionType,
    endsAt.toISOString(),
    now,
    listingId,
  );
  try {
    const { submitWebListingToModeration } = await import('@/lib/moderation/submit-to-moderation');
    void submitWebListingToModeration(listingId, true).catch(() => {});
  } catch {
    /* ignore */
  }
}

export async function createPromotionPurchaseRecord(
  userId: number,
  promotionType: PromotionType,
  paymentMethod: PaymentMethod,
  listingId?: number,
  status: 'pending' | 'completed' = 'pending',
  invoiceId?: string,
): Promise<void> {
  const promotionInfo = PROMOTION_PRICES[promotionType];
  const now = new Date();
  const endsAt = new Date();
  endsAt.setDate(endsAt.getDate() + promotionInfo.duration);
  await ensurePricingSourceColumn();

  if (invoiceId) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "PromotionPurchase" ("userId", "listingId", "promotionType", price, duration, "paymentMethod", status, "invoiceId", "pricingSource", "startsAt", "endsAt", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'catalog', ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      listingId ?? null,
      promotionType,
      promotionInfo.price,
      promotionInfo.duration,
      paymentMethod,
      status,
      invoiceId,
      now.toISOString(),
      endsAt.toISOString(),
    );
  } else {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "PromotionPurchase" ("userId", "listingId", "promotionType", price, duration, "paymentMethod", status, "pricingSource", "startsAt", "endsAt", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, 'catalog', ?, ?, CURRENT_TIMESTAMP)`,
      userId,
      listingId ?? null,
      promotionType,
      promotionInfo.price,
      promotionInfo.duration,
      paymentMethod,
      status,
      now.toISOString(),
      endsAt.toISOString(),
    );
  }
}

export async function processPromotionPurchaseFromBalance(
  userId: number,
  currentBalance: number,
  promotionType: PromotionType,
  listingId: number,
  opts?: { priceOverride?: number },
): Promise<{ newBalance: number; promotionEnds: Date }> {
  const promotionInfo = PROMOTION_PRICES[promotionType];
  const price =
    opts?.priceOverride != null && Number.isFinite(opts.priceOverride)
      ? Number(opts.priceOverride)
      : promotionInfo.price;
  if (price > 0 && currentBalance < price) {
    throw new Error('Insufficient balance');
  }

  const now = nowIso();
  const endsAt = new Date();
  endsAt.setDate(endsAt.getDate() + promotionInfo.duration);

  if (price > 0) {
    const updated = await prisma.$executeRawUnsafe(
      `UPDATE "User" SET balance = balance - ?, "updatedAt" = ? WHERE id = ? AND balance >= ?`,
      price,
      now,
      userId,
      price,
    );
    if (!updated) throw new Error('Insufficient balance');
  }

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT balance FROM "User" WHERE id = ?`,
    userId,
  )) as Array<{ balance: number }>;
  const newBalance = Number(rows[0]?.balance ?? currentBalance);

  if (price > 0) {
    await createTransaction({
      userId,
      type: 'payment',
      amount: price,
      description: `Реклама: ${promotionType}`,
    });
  }

  await createPromotionPurchaseRecord(userId, promotionType, 'balance', listingId, 'completed');
  await applyPromotionPurchaseToListing(listingId, promotionType, endsAt);
  return { newBalance, promotionEnds: endsAt };
}

export async function deductBalance(
  userId: number,
  amount: number,
  description: string,
): Promise<number> {
  if (amount <= 0) {
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT balance FROM "User" WHERE id = ?`,
      userId,
    )) as Array<{ balance: number }>;
    return Number(rows[0]?.balance ?? 0);
  }
  const now = nowIso();
  const updated = await prisma.$executeRawUnsafe(
    `UPDATE "User" SET balance = balance - ?, "updatedAt" = ? WHERE id = ? AND balance >= ?`,
    amount,
    now,
    userId,
    amount,
  );
  if (!updated) throw new Error('Insufficient balance');
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT balance FROM "User" WHERE id = ?`,
    userId,
  )) as Array<{ balance: number }>;
  const newBalance = Number(rows[0]?.balance ?? 0);
  await createTransaction({ userId, type: 'payment', amount, description });
  return newBalance;
}

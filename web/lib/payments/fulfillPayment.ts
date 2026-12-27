import { prisma } from '@/lib/prisma';
import { getMonobankInvoiceStatus } from '@/lib/payments/monobank';
import { applyPromotionPurchaseToListing } from '@/lib/payments/paymentHelpers';
import type { PromotionType } from '@/lib/payments/paymentConstants';
import { submitChannelListingToModeration } from '@/lib/moderation/submit-channel-listing';
import { republishChannelListing } from '@/lib/channel-publish';
import { activateWebBusinessSubscription } from '@/lib/payments/activateBusiness';
import { isValidBusinessPlan, type BusinessPlanId } from '@/lib/payments/businessConstants';

type PaymentRow = { id: number; userId: number; status: string; amountEur: number };

async function findPayment(invoiceId: string): Promise<PaymentRow | null> {
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT id, "userId", status, "amountEur" FROM "Payment" WHERE "invoiceId" = ?`,
    invoiceId,
  )) as PaymentRow[];
  return rows[0] || null;
}

/**
 * Idempotent fulfillment after Monobank confirms success.
 * Used by webhook and check-status.
 */
export async function fulfillSuccessfulPayment(
  invoiceId: string,
  opts?: { webhookData?: Record<string, unknown>; skipRemoteVerify?: boolean },
): Promise<{ ok: boolean; reason?: string }> {
  if (!opts?.skipRemoteVerify) {
    const remote = await getMonobankInvoiceStatus(invoiceId);
    if (remote !== 'success') {
      return { ok: false, reason: `remote_status_${remote || 'unknown'}` };
    }
  }

  const payment = await findPayment(invoiceId);
  if (!payment) return { ok: false, reason: 'payment_not_found' };

  // Claim payment atomically — only one fulfiller wins
  const updateTime = new Date();
  const claimed = await prisma.$executeRawUnsafe(
    `UPDATE "Payment"
     SET status = 'success', "updatedAt" = ?, "completedAt" = COALESCE("completedAt", ?)
     WHERE "invoiceId" = ? AND (status IS DISTINCT FROM 'success' OR "completedAt" IS NULL)`,
    updateTime,
    updateTime,
    invoiceId,
  );
  if (!claimed) {
    return { ok: true, reason: 'already_fulfilled' };
  }

  if (opts?.webhookData) {
    await prisma.$executeRawUnsafe(
      `UPDATE "Payment" SET "webhookData" = ? WHERE "invoiceId" = ?`,
      JSON.stringify(opts.webhookData),
      invoiceId,
    );
  }

  let handledSpecial = false;
  const reference =
    typeof opts?.webhookData?.reference === 'string' ? opts.webhookData.reference : '';

  // Promotions
  const promotions = (await prisma.$queryRawUnsafe(
    `SELECT id, "listingId", "promotionType", duration, "endsAt"
     FROM "PromotionPurchase"
     WHERE "invoiceId" = ? AND status = 'pending'`,
    invoiceId,
  )) as Array<{
    id: number;
    listingId: number | null;
    promotionType: string;
    duration: number | null;
    endsAt: string | Date | null;
  }>;

  if (promotions.length > 0) {
    handledSpecial = true;
    const promotion = promotions[0];
    await prisma.$executeRawUnsafe(
      `UPDATE "PromotionPurchase" SET status = 'paid' WHERE id = ? AND status = 'pending'`,
      promotion.id,
    );
    if (promotion.listingId) {
      const endsAt =
        promotion.endsAt != null
          ? new Date(promotion.endsAt)
          : (() => {
              const d = new Date();
              d.setDate(d.getDate() + (promotion.duration || 7));
              return d;
            })();
      await applyPromotionPurchaseToListing(
        promotion.listingId,
        promotion.promotionType as PromotionType,
        endsAt,
      );
    }
  }

  // Packages
  const packages = (await prisma.$queryRawUnsafe(
    `SELECT id, "listingsCount" FROM "ListingPackagePurchase"
     WHERE "invoiceId" = ? AND status = 'pending'`,
    invoiceId,
  )) as Array<{ id: number; listingsCount: number }>;

  if (packages.length > 0) {
    handledSpecial = true;
    const pkg = packages[0];
    const updated = await prisma.$executeRawUnsafe(
      `UPDATE "ListingPackagePurchase"
       SET status = 'completed', "paidAt" = ?
       WHERE id = ? AND status = 'pending'`,
      updateTime,
      pkg.id,
    );
    if (updated) {
      await prisma.$executeRawUnsafe(
        `UPDATE "User"
         SET "listingPackagesBalance" = "listingPackagesBalance" + ?, "updatedAt" = ?
         WHERE id = ?`,
        pkg.listingsCount,
        updateTime,
        payment.userId,
      );
    }
  }

  // Channel publication / refresh via reference
  const pubMatch = reference.match(/^publication-(\d+)-(\d+)-/);
  const refreshMatch = reference.match(/^refresh-(\d+)-(\d+)-/);
  const channelIdFromRef = Number(pubMatch?.[2] || refreshMatch?.[2] || 0);

  // Also match stored invoice marker
  const channelByInvoice = (await prisma.$queryRawUnsafe(
    `SELECT id FROM "TelegramListing"
     WHERE "channelMessageId" = ? AND "paymentStatus" IN ('pending', 'pending_invoice')`,
    `invoice:${invoiceId}`,
  )) as Array<{ id: number }>;

  const channelIds = new Set<number>();
  if (channelIdFromRef > 0) channelIds.add(channelIdFromRef);
  for (const row of channelByInvoice) channelIds.add(row.id);

  for (const channelId of channelIds) {
    handledSpecial = true;
    const paid = await prisma.$executeRawUnsafe(
      `UPDATE "TelegramListing"
       SET "paymentStatus" = 'paid', "updatedAt" = ?,
           "channelMessageId" = CASE
             WHEN "channelMessageId" LIKE 'invoice:%' THEN NULL
             ELSE "channelMessageId"
           END
       WHERE id = ? AND "paymentStatus" IN ('pending', 'pending_invoice')`,
      updateTime,
      channelId,
    );
    if (!paid) continue;

    if (reference.startsWith('refresh-') || refreshMatch) {
      const ok = await republishChannelListing(channelId);
      if (!ok) {
        console.error('[fulfillPayment] channel republish failed', channelId);
      }
    } else {
      void submitChannelListingToModeration(channelId).catch((err) => {
        console.error('[fulfillPayment] channel moderation failed', err);
      });
    }
  }

  // Business subscription
  const businessSubs = (await prisma.$queryRawUnsafe(
    `SELECT id, "businessProfileId", plan, metadata FROM "BusinessSubscriptionPurchase"
     WHERE "invoiceId" = ? AND status = 'pending'`,
    invoiceId,
  )) as Array<{
    id: number;
    businessProfileId: number;
    plan: string;
    metadata: string | null;
  }>;

  if (businessSubs.length > 0) {
    handledSpecial = true;
    const sub = businessSubs[0];
    const subStarts = new Date();
    const subEnds = new Date(subStarts);
    subEnds.setDate(subEnds.getDate() + 30);

    await prisma.$executeRawUnsafe(
      `UPDATE "BusinessSubscriptionPurchase"
       SET status = 'active', "startsAt" = ?, "endsAt" = ?
       WHERE id = ? AND status = 'pending'`,
      subStarts,
      subEnds,
      sub.id,
    );

    if (isValidBusinessPlan(sub.plan)) {
      await activateWebBusinessSubscription(
        payment.userId,
        sub.businessProfileId,
        sub.plan as BusinessPlanId,
      );
    }
  }

  if (!handledSpecial) {
    const amountInEur = Number(payment.amountEur);
    if (Number.isFinite(amountInEur) && amountInEur > 0) {
      await prisma.$executeRawUnsafe(
        `UPDATE "User" SET balance = balance + ?, "updatedAt" = ? WHERE id = ?`,
        amountInEur,
        updateTime,
        payment.userId,
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO "Transaction" ("userId", type, amount, currency, "paymentMethod", status, description, metadata, "createdAt", "completedAt")
         VALUES (?, 'payment', ?, 'EUR', 'monobank', 'completed', ?, ?, ?, ?)`,
        payment.userId,
        amountInEur,
        `Поповнення балансу через Monobank (${invoiceId})`,
        JSON.stringify({ invoiceId }),
        updateTime,
        updateTime,
      );
    }
  }

  return { ok: true };
}

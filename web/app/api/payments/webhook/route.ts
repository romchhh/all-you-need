import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fulfillSuccessfulPayment } from '@/lib/payments/fulfillPayment';

function parseReferenceUserId(reference: unknown): number | null {
  if (typeof reference !== 'string') return null;
  const match = reference.match(/^(?:balance|promo|package|business|publication|refresh)-(\d+)-/);
  if (!match) return null;
  const userId = Number(match[1]);
  return Number.isFinite(userId) ? userId : null;
}

async function ensurePaymentRow(webhookData: {
  invoiceId: string;
  amount?: number;
  reference?: string;
  pageUrl?: string;
}) {
  const existing = (await prisma.$queryRawUnsafe(
    `SELECT id FROM "Payment" WHERE "invoiceId" = ?`,
    webhookData.invoiceId,
  )) as Array<{ id: number }>;
  if (existing[0]) return true;

  const userId = parseReferenceUserId(webhookData.reference);
  if (!userId || !webhookData.amount || webhookData.amount <= 0) return false;

  try {
    await prisma.payment.create({
      data: {
        userId,
        invoiceId: webhookData.invoiceId,
        amount: webhookData.amount,
        amountEur: webhookData.amount / 100,
        currency: 'EUR',
        status: 'created',
        pageUrl: webhookData.pageUrl || null,
        webhookData: JSON.stringify(webhookData),
      },
    });
    return true;
  } catch (error: unknown) {
    const code =
      typeof error === 'object' && error && 'code' in error
        ? (error as { code?: string }).code
        : undefined;
    return code === 'P2002';
  }
}

export async function GET() {
  return NextResponse.json({ status: 'ok', message: 'Webhook endpoint is accessible' });
}

export async function POST(request: NextRequest) {
  try {
    const webhookData = await request.json();
    const { invoiceId, status } = webhookData as { invoiceId?: string; status?: string };

    if (!invoiceId) {
      return NextResponse.json({ error: 'invoiceId is required' }, { status: 400 });
    }

    await ensurePaymentRow(webhookData);

    // Always persist latest status from Monobank
    await prisma.$executeRawUnsafe(
      `UPDATE "Payment" SET status = CASE WHEN status = 'success' THEN status ELSE ? END,
        "webhookData" = ?, "updatedAt" = ?
       WHERE "invoiceId" = ?`,
      status || 'processing',
      JSON.stringify(webhookData),
      new Date(),
      invoiceId,
    );

    if (status === 'success') {
      // Verifies with Monobank API before side effects (anti-forgery)
      const result = await fulfillSuccessfulPayment(invoiceId, { webhookData });
      if (!result.ok && result.reason !== 'already_fulfilled') {
        console.error('[Webhook] fulfill failed', result);
        return NextResponse.json({ error: 'Fulfillment failed', reason: result.reason }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Webhook] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 },
    );
  }
}

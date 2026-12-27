import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fulfillSuccessfulPayment } from '@/lib/payments/fulfillPayment';
import { getMonobankInvoice } from '@/lib/payments/monobank';

function parseReferenceUserId(reference: unknown): number | null {
  if (typeof reference !== 'string') return null;
  const match = reference.match(/^(?:balance|promo|package|business|publication|refresh)-(\d+)-/);
  if (!match) return null;
  const userId = Number(match[1]);
  return Number.isFinite(userId) ? userId : null;
}

async function ensurePaymentRow(opts: {
  invoiceId: string;
  amount?: number;
  reference?: string;
  pageUrl?: string;
}) {
  const existing = (await prisma.$queryRawUnsafe(
    `SELECT id FROM "Payment" WHERE "invoiceId" = ?`,
    opts.invoiceId,
  )) as Array<{ id: number }>;
  if (existing[0]) return true;

  const userId = parseReferenceUserId(opts.reference);
  if (!userId || !opts.amount || opts.amount <= 0) return false;

  try {
    await prisma.payment.create({
      data: {
        userId,
        invoiceId: opts.invoiceId,
        amount: opts.amount,
        amountEur: opts.amount / 100,
        currency: 'EUR',
        status: 'created',
        pageUrl: opts.pageUrl || null,
        webhookData: JSON.stringify(opts),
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
    const invoiceId = typeof webhookData?.invoiceId === 'string' ? webhookData.invoiceId : '';

    if (!invoiceId) {
      return NextResponse.json({ error: 'invoiceId is required' }, { status: 400 });
    }

    // Trust only Monobank API status. The webhook body is not a proof of payment.
    const remote = await getMonobankInvoice(invoiceId);
    if (!remote) {
      return NextResponse.json({ error: 'Invoice not verified' }, { status: 400 });
    }

    await ensurePaymentRow({
      invoiceId,
      amount: remote.amount,
      reference: remote.reference,
      pageUrl: typeof webhookData?.pageUrl === 'string' ? webhookData.pageUrl : undefined,
    });

    await prisma.$executeRawUnsafe(
      `UPDATE "Payment" SET status = CASE WHEN status = 'success' AND "completedAt" IS NOT NULL THEN status ELSE ? END,
        "webhookData" = ?, "updatedAt" = ?
       WHERE "invoiceId" = ?`,
      remote.status === 'success' ? 'processing' : remote.status,
      JSON.stringify({ ...webhookData, remoteStatus: remote.status, reference: remote.reference }),
      new Date(),
      invoiceId,
    );

    if (remote.status === 'success') {
      const result = await fulfillSuccessfulPayment(invoiceId, {
        webhookData: { ...webhookData, reference: remote.reference || webhookData?.reference },
        skipRemoteVerify: true,
      });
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

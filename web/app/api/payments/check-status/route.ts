import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { getMonobankInvoiceStatus } from '@/lib/payments/monobank';
import { fulfillSuccessfulPayment } from '@/lib/payments/fulfillPayment';

export async function GET(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const invoiceId = request.nextUrl.searchParams.get('invoiceId');
    if (!invoiceId) {
      return NextResponse.json({ error: 'invoiceId required' }, { status: 400 });
    }

    const payment = await prisma.payment.findFirst({
      where: { invoiceId, userId },
      select: { id: true, status: true, amountEur: true, completedAt: true },
    });
    if (!payment) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }

    if (payment.status === 'success' && payment.completedAt) {
      return NextResponse.json({ status: 'success', amountEur: payment.amountEur });
    }

    const remote = await getMonobankInvoiceStatus(invoiceId);
    if (remote === 'success') {
      const fulfilled = await fulfillSuccessfulPayment(invoiceId, { skipRemoteVerify: true });
      if (!fulfilled.ok && fulfilled.reason !== 'already_fulfilled') {
        return NextResponse.json({ status: 'processing', amountEur: payment.amountEur });
      }
      return NextResponse.json({ status: 'success', amountEur: payment.amountEur, fulfilled: true });
    }

    return NextResponse.json({
      status: remote || (payment.status === 'success' ? 'processing' : payment.status),
      amountEur: payment.amountEur,
    });
  } catch (error) {
    console.error('[GET /api/payments/check-status]', error);
    return NextResponse.json({ error: 'Failed to check status' }, { status: 500 });
  }
}

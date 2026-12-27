import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { createMonobankInvoiceForUser, monobankUserError } from '@/lib/payments/monobank';
import { getRequestLang } from '@/lib/request-lang';

/**
 * Balance top-up only.
 * Packages / promotions / channel publication create invoices via their dedicated routes
 * so webhook fulfillment can find purchase rows.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < 5) {
      return NextResponse.json({ error: 'Minimum top-up is 5 EUR' }, { status: 400 });
    }

    const type = String(body.type || 'balance');
    if (type !== 'balance') {
      return NextResponse.json(
        { error: 'Use /api/listings/packages, /api/listings/promotions or /api/channel-listings for paid products' },
        { status: 400 },
      );
    }

    const result = await createMonobankInvoiceForUser({
      userId,
      amount,
      type: 'balance',
      description: body.description ? String(body.description) : undefined,
      lang: body.lang === 'ru' ? 'ru' : 'uk',
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('[POST /api/payments/create-invoice]', error);
    const lang = (await getRequestLang()) === 'ru' ? 'ru' : 'uk';
    return NextResponse.json(
      { error: monobankUserError(error, lang) },
      { status: 502 },
    );
  }
}

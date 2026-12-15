import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import {
  PACKAGE_PRICES,
  isValidPackageType,
  type PackageType,
} from '@/lib/payments/paymentConstants';
import {
  processPackagePurchaseFromBalance,
  createPackagePurchaseRecord,
} from '@/lib/payments/paymentHelpers';
import { createMonobankInvoiceForUser } from '@/lib/payments/monobank';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({
      packages: PACKAGE_PRICES,
      currentBalance: user.listingPackagesBalance || 0,
      walletBalance: Number(user.balance || 0),
      hasUsedFreeAd: user.hasUsedFreeAd || false,
    });
  } catch (error) {
    console.error('[GET /api/listings/packages]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { packageType, paymentMethod, lang } = body as {
      packageType?: string;
      paymentMethod?: string;
      lang?: string;
    };

    if (!packageType || !paymentMethod || !isValidPackageType(packageType)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const user = await getSessionUser();
    if (!user || user.id !== userId) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const packageInfo = PACKAGE_PRICES[packageType as PackageType];

    if (paymentMethod === 'balance') {
      try {
        const { newBalance, newPackagesBalance } = await processPackagePurchaseFromBalance(
          userId,
          Number(user.balance || 0),
          user.listingPackagesBalance || 0,
          packageType as PackageType,
        );
        await createPackagePurchaseRecord(userId, packageType as PackageType, 'balance', 'completed');
        return NextResponse.json({ success: true, newBalance, newPackagesBalance });
      } catch (error) {
        if (error instanceof Error && error.message === 'Insufficient balance') {
          return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
        }
        throw error;
      }
    }

    if (paymentMethod === 'direct') {
      const invoice = await createMonobankInvoiceForUser({
        userId,
        amount: packageInfo.price,
        type: 'package',
        packageType,
        description: `Пакет: ${packageInfo.count}`,
        lang: lang === 'ru' ? 'ru' : 'uk',
      });
      await createPackagePurchaseRecord(
        userId,
        packageType as PackageType,
        'direct',
        'pending',
        invoice.invoiceId,
      );
      return NextResponse.json({
        success: true,
        paymentRequired: true,
        invoiceId: invoice.invoiceId,
        pageUrl: invoice.pageUrl,
        amount: packageInfo.price,
      });
    }

    return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
  } catch (error) {
    console.error('[POST /api/listings/packages]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed' },
      { status: 500 },
    );
  }
}

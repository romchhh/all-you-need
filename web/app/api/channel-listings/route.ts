import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { persistListingImages } from '@/lib/listing-images-server';
import {
  CHANNEL_TARIFF_PRICES,
  isValidChannelTariff,
  sumChannelTariffs,
  type ChannelTariff,
} from '@/lib/payments/paymentConstants';
import { deductBalance } from '@/lib/payments/paymentHelpers';
import { createMonobankInvoiceForUser } from '@/lib/payments/monobank';
import { submitChannelListingToModeration } from '@/lib/moderation/submit-channel-listing';
import { persistChannelListingRegion } from '@/lib/channel-region';
import { listingContactError, userHasListingContact } from '@/lib/seller-contact';

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const rows = await prisma.telegramListing.findMany({
      where: { userId, NOT: { status: 'deleted' } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        title: true,
        status: true,
        paymentStatus: true,
        publicationTariff: true,
        price: true,
        currency: true,
        createdAt: true,
        publishedAt: true,
      },
    });
    return NextResponse.json({ items: rows, tariffs: CHANNEL_TARIFF_PRICES });
  } catch (error) {
    console.error('[GET /api/channel-listings]', error);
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
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const location = String(body.location || '').trim();
    const category = String(body.category || 'services_work').trim();
    const price = Number(body.price);
    const currency = String(body.currency || 'EUR');
    const rawImages = Array.isArray(body.images) ? body.images.map(String) : [];
    const tariffsRaw = Array.isArray(body.tariffs) ? body.tariffs.map(String) : ['standard'];
    const paymentMethod = String(body.paymentMethod || 'direct') as 'balance' | 'direct';
    const lang = body.lang === 'ru' ? 'ru' : 'uk';

    const selected = Array.from(
      new Set(['standard', ...tariffsRaw.filter((t: string) => isValidChannelTariff(t))]),
    ) as ChannelTariff[];
    const amount = sumChannelTariffs(selected);
    // Bot expects JSON array string like '["standard","highlighted"]'
    const tariffKey = JSON.stringify(selected);

    if (!title || title.length < 3) {
      return NextResponse.json({ error: 'Title too short' }, { status: 400 });
    }
    if (!description || description.length < 10) {
      return NextResponse.json({ error: 'Description too short' }, { status: 400 });
    }
    if (!location) {
      return NextResponse.json({ error: 'Location required' }, { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: 'Invalid price' }, { status: 400 });
    }
    if (!(await userHasListingContact(userId, 'personal'))) {
      return NextResponse.json({ error: listingContactError(lang), needsContact: true }, { status: 400 });
    }

    const images = await persistListingImages(userId, rawImages);

    const listing = await prisma.telegramListing.create({
      data: {
        userId,
        title,
        description,
        price,
        currency,
        category,
        subcategory: body.subcategory ? String(body.subcategory) : null,
        condition: String(body.condition || 'good'),
        location,
        images: JSON.stringify(images),
        status: 'pending_moderation',
        moderationStatus: 'pending',
        publicationTariff: tariffKey,
        paymentStatus: amount <= 0 ? 'paid' : 'pending',
      },
    });
    await persistChannelListingRegion(listing.id, location);

    if (amount <= 0) {
      void submitChannelListingToModeration(listing.id).catch(() => {});
      return NextResponse.json({ ok: true, id: listing.id, paid: true });
    }

    if (paymentMethod === 'balance') {
      const user = await getSessionUser();
      if (!user || Number(user.balance) < amount) {
        await prisma.telegramListing.delete({ where: { id: listing.id } }).catch(() => {});
        return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
      }
      await deductBalance(userId, amount, `Публікація в канал #${listing.id}`);
      await prisma.telegramListing.update({
        where: { id: listing.id },
        data: { paymentStatus: 'paid' },
      });
      void submitChannelListingToModeration(listing.id).catch(() => {});
      return NextResponse.json({ ok: true, id: listing.id, paid: true });
    }

    const invoice = await createMonobankInvoiceForUser({
      userId,
      amount,
      type: 'publication',
      channelListingId: listing.id,
      description: `Публікація в канал: ${title.slice(0, 40)}`,
      lang,
    });

    await prisma.telegramListing.update({
      where: { id: listing.id },
      data: {
        paymentStatus: 'pending_invoice',
        channelMessageId: `invoice:${invoice.invoiceId}`,
      },
    });

    return NextResponse.json({
      ok: true,
      id: listing.id,
      paymentRequired: true,
      pageUrl: invoice.pageUrl,
      invoiceId: invoice.invoiceId,
      amount,
    });
  } catch (error) {
    console.error('[POST /api/channel-listings]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed' },
      { status: 500 },
    );
  }
}

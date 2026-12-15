import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { HEADER_CITIES } from '@/lib/cities';

function normalizeCity(city: string): string | null {
  const raw = city.trim();
  if (!raw) return null;
  const found = HEADER_CITIES.find(
    (c) =>
      c.id.toLowerCase() === raw.toLowerCase() ||
      c.uk.toLowerCase() === raw.toLowerCase() ||
      c.ru.toLowerCase() === raw.toLowerCase(),
  );
  return found?.id || raw;
}

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rows = await prisma.citySubscription.findMany({
      where: { userId },
      orderBy: { cityKey: 'asc' },
      select: { cityKey: true, createdAt: true },
    });

    return NextResponse.json({
      cities: rows.map((r) => r.cityKey),
      items: rows,
      available: HEADER_CITIES,
    });
  } catch (error) {
    console.error('[city-subscriptions GET]', error);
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
    const cityKey = normalizeCity(String(body.city || ''));
    if (!cityKey) {
      return NextResponse.json({ error: 'Invalid city' }, { status: 400 });
    }

    await prisma.citySubscription.upsert({
      where: { userId_cityKey: { userId, cityKey } },
      create: { userId, cityKey },
      update: {},
    });

    return NextResponse.json({ success: true, cityKey });
  } catch (error) {
    console.error('[city-subscriptions POST]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const city =
      request.nextUrl.searchParams.get('city') ||
      String((await request.json().catch(() => ({}))).city || '');
    const cityKey = normalizeCity(city);
    if (!cityKey) {
      return NextResponse.json({ error: 'Invalid city' }, { status: 400 });
    }

    await prisma.citySubscription.deleteMany({
      where: { userId, cityKey },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[city-subscriptions DELETE]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

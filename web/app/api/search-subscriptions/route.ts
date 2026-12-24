import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { normalizeQueryKey } from '@/lib/search-query';
import { ensureSearchSubscriptionTable } from '@/lib/ensure-runtime-tables';

export const dynamic = 'force-dynamic';

const MIN_QUERY_LENGTH = 2;

function normalizeEntityMode(raw: string | null | undefined): 'listings' | 'businesses' {
  return raw === 'businesses' ? 'businesses' : 'listings';
}

export async function GET(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureSearchSubscriptionTable();

    const query = request.nextUrl.searchParams.get('query');
    const mode = normalizeEntityMode(request.nextUrl.searchParams.get('mode'));

    if (!query) {
      const rows = await prisma.searchSubscription.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { queryKey: true, queryText: true, entityMode: true },
      });
      return NextResponse.json({
        subscriptions: rows.map((r) => ({
          queryKey: r.queryKey,
          queryText: r.queryText,
          mode: r.entityMode,
        })),
      });
    }

    const queryKey = normalizeQueryKey(query);
    if (queryKey.length < MIN_QUERY_LENGTH) {
      return NextResponse.json({ error: 'Invalid query' }, { status: 400 });
    }
    const row = await prisma.searchSubscription.findFirst({
      where: { userId, queryKey, entityMode: mode },
      select: { id: true },
    });
    return NextResponse.json({ subscribed: !!row, queryKey, mode });
  } catch (error) {
    console.error('[search-subscriptions GET]', error);
    return NextResponse.json({ error: 'Failed to fetch subscriptions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureSearchSubscriptionTable();

    const body = await request.json();
    const query = typeof body.query === 'string' ? body.query : '';
    const mode = normalizeEntityMode(body.mode as string | undefined);
    const queryText = query.trim().replace(/\s+/g, ' ');
    const queryKey = normalizeQueryKey(queryText);
    if (queryKey.length < MIN_QUERY_LENGTH) {
      return NextResponse.json({ error: 'Invalid query' }, { status: 400 });
    }

    await prisma.searchSubscription.upsert({
      where: {
        userId_queryKey_entityMode: { userId, queryKey, entityMode: mode },
      },
      create: { userId, queryKey, queryText, entityMode: mode },
      update: { queryText },
    });

    return NextResponse.json({ success: true, queryKey, mode, subscribed: true });
  } catch (error) {
    console.error('[search-subscriptions POST]', error);
    return NextResponse.json({ error: 'Failed to subscribe' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureSearchSubscriptionTable();

    const query = request.nextUrl.searchParams.get('query');
    const mode = normalizeEntityMode(request.nextUrl.searchParams.get('mode'));
    if (!query) {
      return NextResponse.json({ error: 'query is required' }, { status: 400 });
    }
    const queryKey = normalizeQueryKey(query);
    if (queryKey.length < MIN_QUERY_LENGTH) {
      return NextResponse.json({ error: 'Invalid query' }, { status: 400 });
    }

    await prisma.searchSubscription.deleteMany({
      where: { userId, queryKey, entityMode: mode },
    });
    return NextResponse.json({ success: true, subscribed: false });
  } catch (error) {
    console.error('[search-subscriptions DELETE]', error);
    return NextResponse.json({ error: 'Failed to unsubscribe' }, { status: 500 });
  }
}

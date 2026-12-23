import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { listFavoriteIds, toggleFavorite } from '@/lib/favorites';

export async function GET() {
  const userId = await requireSessionUserId();
  if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const favorites = await listFavoriteIds(userId);
  return NextResponse.json({ favorites });
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const listingId = Number(body.listingId);
    if (!Number.isFinite(listingId) || listingId <= 0) {
      return NextResponse.json({ error: 'Invalid listingId' }, { status: 400 });
    }
    const result = await toggleFavorite(userId, listingId);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof Error && error.message === 'LISTING_NOT_PUBLIC') {
      return NextResponse.json({ error: 'Listing is not available' }, { status: 404 });
    }
    console.error('[POST /api/favorites]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

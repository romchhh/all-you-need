import { NextRequest, NextResponse } from 'next/server';
import { getListingDetail, listSellerOtherListings, listSimilarForListing } from '@/lib/listings';
import { getRequestLang } from '@/lib/request-lang';
import { hydrateFavoriteFlags } from '@/lib/hydrate-favorites';
import { isPubliclyVisible } from '@/lib/listing-status';
import { auth } from '@/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const id = Number((await params).id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ cards: [] }, { status: 400 });
    }
    const lang = await getRequestLang(request.nextUrl.searchParams.get('lang'));
    const listing = await getListingDetail(id, lang);
    if (!listing) return NextResponse.json({ cards: [] }, { status: 404 });

    const session = await auth();
    const sessionUserId = Number(session?.user?.id) || 0;
    const isOwner = sessionUserId > 0 && sessionUserId === listing.userId;
    if (!isPubliclyVisible(listing) && !isOwner) {
      return NextResponse.json({ cards: [] }, { status: 404 });
    }

    const kind = request.nextUrl.searchParams.get('kind') === 'seller' ? 'seller' : 'similar';
    const offset = Math.max(0, Number(request.nextUrl.searchParams.get('offset') || 0) || 0);
    const limit = Math.min(24, Math.max(1, Number(request.nextUrl.searchParams.get('limit') || 12) || 12));

    const cards =
      kind === 'seller'
        ? await listSellerOtherListings(
            listing.seller.userId,
            listing.id,
            lang,
            limit,
            listing.seller.kind,
            offset,
          )
        : await listSimilarForListing(listing, lang, limit, null, offset);

    return NextResponse.json({
      cards: await hydrateFavoriteFlags(cards),
      offset,
      limit,
    });
  } catch (error) {
    console.error('[GET /api/listings/:id/related]', error);
    return NextResponse.json({ cards: [] }, { status: 500 });
  }
}

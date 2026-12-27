import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { listingHref } from '@/lib/urls';

export async function GET(request: NextRequest) {
  const id = Number(request.nextUrl.searchParams.get('id'));
  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }
  const listing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true, title: true },
  });
  if (!listing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ href: listingHref(listing.id, listing.title || '') });
}

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { publicListingWhere } from '@/lib/catalog-filters';
import { getRequestCity } from '@/lib/request-city';
import { getRequestLang } from '@/lib/request-lang';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const lang = await getRequestLang(url.searchParams.get('lang'));
    const city = await getRequestCity(url.searchParams.get('city'));
    const rows = await prisma.listing.findMany({
      where: publicListingWhere(city),
      orderBy: [{ views: 'desc' }, { id: 'desc' }],
      take: 12,
      select: { title: true },
    });
    const queries = Array.from(
      new Set(
        rows
          .map((row) => row.title.replace(/\s+/g, ' ').trim())
          .filter((title) => title.length >= 3)
          .map((title) => title.slice(0, 42)),
      ),
    ).slice(0, 8);
    return NextResponse.json({ queries, lang });
  } catch (error) {
    console.error('[GET /api/search/discover]', error);
    return NextResponse.json({ queries: [] });
  }
}

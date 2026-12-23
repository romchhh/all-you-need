import { NextRequest, NextResponse } from 'next/server';
import { countAllBusinesses, listAllBusinesses, type BusinessCatalogFilters } from '@/lib/home';
import { getRequestCity } from '@/lib/request-city';
import { getRequestLang } from '@/lib/request-lang';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const lang = await getRequestLang(sp.get('lang'));
    const city = await getRequestCity(sp.get('city'));
    const search = sp.get('q') || undefined;
    const offset = Math.max(0, Number(sp.get('offset') || 0) || 0);
    const limit = Math.min(60, Math.max(1, Number(sp.get('limit') || 24) || 24));
    const area = sp.get('area');
    const sort = sp.get('bizSort');
    const filters: BusinessCatalogFilters = {
      sphere: (sp.get('sphere') || '').trim() || undefined,
      direction: (sp.get('direction') || '').trim() || undefined,
      serviceArea: area === 'city_only' || area === 'city_radius' || area === 'all_germany' ? area : undefined,
      minRating: Number(sp.get('minRating')) > 0 ? Number(sp.get('minRating')) : undefined,
      sort: sort === 'rating' || sort === 'newest' || sort === 'followers' ? sort : 'followers',
    };
    const [cards, total] = await Promise.all([
      listAllBusinesses(lang, limit, city, search, offset, filters),
      countAllBusinesses(city, search, filters),
    ]);
    return NextResponse.json({ cards, total, offset, limit });
  } catch (error) {
    console.error('[GET /api/businesses]', error);
    return NextResponse.json({ cards: [], total: 0 }, { status: 500 });
  }
}

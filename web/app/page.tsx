import type { Metadata } from 'next';
import { HomeSections } from '@/components/HomeSections';
import {
  listFeaturedBusinesses,
  listFeedListings,
  listPopularCategoryPhotos,
  listRealtySection,
} from '@/lib/home';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata, SITE_NAME, SITE_TAGLINE_RU, SITE_TAGLINE_UK } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const description = lang === 'uk' ? SITE_TAGLINE_UK : SITE_TAGLINE_RU;
  return pageMetadata({
    title: SITE_NAME,
    description,
    path: '/',
    lang,
  });
}

export default async function HomePage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const [businesses, popular, realty, feed] = await Promise.all([
    listFeaturedBusinesses(lang, 12),
    listPopularCategoryPhotos(lang),
    listRealtySection(lang),
    listFeedListings(lang, 12),
  ]);

  return (
    <HomeSections
      t={t}
      lang={lang}
      businesses={businesses}
      popular={popular}
      realty={realty}
      feed={feed}
    />
  );
}

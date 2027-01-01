import type { Metadata } from 'next';
import { HomeSections } from '@/components/HomeSections';
import {
  listFeaturedBusinesses,
  listFeedListings,
  listHomeCategoryBlocks,
} from '@/lib/home';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata, SITE_NAME, SITE_TAGLINE_RU, SITE_TAGLINE_UK } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { hydrateFavoriteGroups } from '@/lib/hydrate-favorites';
import { getRequestCity } from '@/lib/request-city';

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
  const city = await getRequestCity(sp?.city);
  const t = getLocale(lang);
  const [businesses, categoryBlocks, feed] = await Promise.all([
    listFeaturedBusinesses(lang, 12, city),
    listHomeCategoryBlocks(lang, city),
    listFeedListings(lang, 24, city),
  ]);
  const popular = categoryBlocks.popular;
  const realty = categoryBlocks.featured;

  const [forYou, newest, realtyCards, ...popularTiles] = await hydrateFavoriteGroups([
    feed.forYou,
    feed.newest,
    realty.cards,
    ...popular.map((block) => block.tiles),
  ]);

  return (
    <HomeSections
      t={t}
      lang={lang}
      businesses={businesses}
      city={city}
      popular={popular.map((block, index) => ({ ...block, tiles: popularTiles[index] || block.tiles }))}
      realty={{ ...realty, cards: realtyCards }}
      feed={{ forYou, newest }}
    />
  );
}

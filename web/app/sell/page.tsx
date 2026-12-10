import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SellHub } from '@/components/SellHub';
import { requireSessionUserId } from '@/lib/session-user';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

export const metadata: Metadata = pageMetadata({
  title: 'Разместить объявление',
  description: 'Создание объявления на TradeGround',
  path: '/sell',
  noIndex: true,
});

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export default async function SellPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const userId = await requireSessionUserId();
  if (userId == null) redirect(`${withLang('/login', lang)}?callbackUrl=/sell`);

  return (
    <div className="tg-container py-8 sm:py-10">
      <SellHub t={t} lang={lang} ownerKey={`user:${userId}`} />
    </div>
  );
}

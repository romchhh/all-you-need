import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ListingEditor } from '@/components/ListingEditor';
import { requireSessionUserId } from '@/lib/session-user';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

export const metadata: Metadata = pageMetadata({
  title: 'Новое объявление',
  description: 'Создание объявления на TradeGround',
  path: '/sell/new',
  noIndex: true,
});

type PageProps = {
  searchParams?:
    | Promise<{ lang?: string; draft?: string }>
    | { lang?: string; draft?: string };
};

export default async function NewListingPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const userId = await requireSessionUserId();
  if (userId == null) redirect(`${withLang('/login', lang)}?callbackUrl=/sell/new`);

  return (
    <div className="tg-container py-8 sm:py-10">
      <ListingEditor
        t={t}
        lang={lang}
        ownerKey={`user:${userId}`}
        draftId={sp?.draft || undefined}
      />
    </div>
  );
}

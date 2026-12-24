import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ReferralPanel } from '@/components/ReferralPanel';
import { getSessionUser } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { pageMetadata } from '@/lib/seo';
import type { Lang } from '@/lib/i18n';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Реферальна програма' : 'Реферальная программа',
    description: lang === 'uk' ? 'Запрошуйте друзів у TradeGround' : 'Приглашайте друзей в TradeGround',
    path: '/referral',
    noIndex: true,
    lang,
  });
}

export default async function ReferralPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const user = await getSessionUser();
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/referral', lang))}`,
    );
  }
  return (
    <div className="tg-container max-w-2xl py-8 sm:py-12">
      <h1 className="text-[26px] font-bold tracking-tight text-[var(--tg-ink)]">
        {lang === 'uk' ? 'Реферальна програма' : 'Реферальная программа'}
      </h1>
      <p className="mt-2 text-[14px] text-[var(--tg-muted)]">
        {lang === 'uk'
          ? 'Поділіться посиланням на бота. Винагорода нараховується після першої публікації запрошеного.'
          : 'Поделитесь ссылкой на бота. Награда начисляется после первой публикации приглашённого.'}
      </p>
      <div className="mt-6">
        <ReferralPanel lang={lang} />
      </div>
    </div>
  );
}

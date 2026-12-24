import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NotificationsInbox } from '@/components/NotificationsInbox';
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
    title: lang === 'uk' ? 'Сповіщення' : 'Уведомления',
    description: lang === 'uk' ? 'Сповіщення TradeGround' : 'Уведомления TradeGround',
    path: '/profile/notifications',
    noIndex: true,
    lang,
  });
}

export default async function NotificationsPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const user = await getSessionUser();
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile/notifications', lang))}`,
    );
  }
  return (
    <div className="tg-container max-w-2xl py-8 sm:py-12">
      <h1 className="text-[26px] font-bold tracking-tight text-[var(--tg-ink)]">
        {lang === 'uk' ? 'Сповіщення' : 'Уведомления'}
      </h1>
      <p className="mt-2 text-[14px] text-[var(--tg-muted)]">
        {lang === 'uk'
          ? 'Модерація, закінчення терміну, відгуки та нагадування зʼявляються тут і на email.'
          : 'Модерация, окончание срока, отзывы и напоминания появляются здесь и на email.'}
      </p>
      <div className="mt-6">
        <NotificationsInbox lang={lang} />
      </div>
    </div>
  );
}

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { pageMetadata } from '@/lib/seo';
import type { Lang } from '@/lib/i18n';
import { CitySubscriptionsManager } from '@/components/CitySubscriptionsManager';
import { SearchSubscriptionsManager } from '@/components/SearchSubscriptionsManager';
import { FollowedBusinessesManager } from '@/components/FollowedBusinessesManager';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Підписки' : 'Подписки',
    description:
      lang === 'uk'
        ? 'Сповіщення про нові оголошення у ваших містах'
        : 'Уведомления о новых объявлениях в ваших городах',
    path: '/subscriptions',
    noIndex: true,
    lang,
  });
}

export default async function SubscriptionsPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const uk = lang === 'uk';
  const user = await getSessionUser();
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/subscriptions', lang))}`,
    );
  }

  return (
    <div className="tg-container py-8 sm:py-12">
      <Link
        href={withLang('/profile', lang)}
        className="text-[13px] font-medium text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
      >
        ← {uk ? 'До профілю' : 'К профилю'}
      </Link>
      <h1 className="mt-2 text-[28px] font-bold tracking-tight text-[var(--tg-ink)]">
        {uk ? 'Підписки' : 'Подписки'}
      </h1>
      <p className="mt-2 max-w-xl text-[14px] text-[var(--tg-muted)]">
        {uk
          ? 'Отримуйте сповіщення в Telegram про нові оголошення у вибраних містах (як у боті).'
          : 'Получайте уведомления в Telegram о новых объявлениях в выбранных городах (как в боте).'}
      </p>
      {!user.telegramId ? (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          {uk
            ? 'Підключіть Telegram у профілі / через бота, щоб отримувати сповіщення.'
            : 'Подключите Telegram в профиле / через бота, чтобы получать уведомления.'}
        </p>
      ) : null}
      <div className="mt-8">
        <h2 className="mb-3 text-[18px] font-bold text-[var(--tg-ink)]">
          {uk ? 'Міста' : 'Города'}
        </h2>
        <CitySubscriptionsManager lang={lang} />
      </div>
      <div className="mt-10">
        <h2 className="mb-3 text-[18px] font-bold text-[var(--tg-ink)]">
          {uk ? 'Пошукові запити' : 'Поисковые запросы'}
        </h2>
        <SearchSubscriptionsManager lang={lang} />
      </div>
      <div className="mt-10">
        <h2 className="mb-3 text-[18px] font-bold text-[var(--tg-ink)]">
          {uk ? 'Бізнеси' : 'Бизнесы'}
        </h2>
        <FollowedBusinessesManager lang={lang} />
      </div>
    </div>
  );
}

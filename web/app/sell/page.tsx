import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SellHub } from '@/components/SellHub';
import { getSessionUser, requireSessionUserId } from '@/lib/session-user';
import { userHasPublishedBusiness } from '@/lib/listings';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?:
    | Promise<{ lang?: string; city?: string; profileType?: string }>
    | { lang?: string; city?: string; profileType?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Розмістити оголошення' : 'Разместить объявление',
    description:
      lang === 'uk' ? 'Створення оголошення на TradeGround' : 'Создание объявления на TradeGround',
    path: '/sell',
    noIndex: true,
    lang,
  });
}

export default async function SellPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const userId = await requireSessionUserId();
  if (userId == null) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell', lang))}`,
    );
  }
  const user = await getSessionUser();
  const canUseBusiness = await userHasPublishedBusiness(userId);

  const profileType =
    (sp?.profileType === 'business' && canUseBusiness) || sp?.profileType === 'personal'
      ? sp.profileType
      : undefined;

  return (
    <div className="tg-container py-6 sm:py-8">
      <SellHub
        t={t}
        lang={lang}
        ownerKey={`user:${userId}`}
        profileType={profileType}
        hasBusiness={Boolean(user?.businessProfile)}
        canUseBusiness={canUseBusiness}
      />
    </div>
  );
}

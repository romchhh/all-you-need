import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ListingEditor } from '@/components/ListingEditor';
import { requireSessionUserId } from '@/lib/session-user';
import { userHasPublishedBusiness } from '@/lib/listings';
import { listingContactFlags } from '@/lib/seller-contact';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { getRequestCity } from '@/lib/request-city';

type PageProps = {
  searchParams?:
    | Promise<{ lang?: string; draft?: string; profileType?: string }>
    | { lang?: string; draft?: string; profileType?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Нове оголошення' : 'Новое объявление',
    description:
      lang === 'uk' ? 'Створення оголошення на TradeGround' : 'Создание объявления на TradeGround',
    path: '/sell/new',
    noIndex: true,
    lang,
  });
}

export default async function NewListingPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const userId = await requireSessionUserId();
  if (userId == null) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell/new', lang))}`,
    );
  }

  const canUseBusiness = await userHasPublishedBusiness(userId);
  const contacts = await listingContactFlags(userId);
  const defaultCity = (await getRequestCity()) || 'Berlin';
  const profileType =
    (sp?.profileType === 'business' && canUseBusiness) || sp?.profileType === 'personal'
      ? sp.profileType
      : undefined;

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-6 sm:py-8 lg:max-w-5xl">
      <ListingEditor
        t={t}
        lang={lang}
        ownerKey={`user:${userId}`}
        draftId={sp?.draft || undefined}
        canUseBusiness={canUseBusiness}
        defaultCity={defaultCity}
        hasPersonalContact={contacts.personal}
        hasBusinessContact={contacts.business}
        initial={profileType ? { profileType } : undefined}
      />
    </div>
  );
}

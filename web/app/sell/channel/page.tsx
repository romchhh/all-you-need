import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ChannelListingEditor } from '@/components/ChannelListingEditor';
import { getSessionUser } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { pageMetadata } from '@/lib/seo';
import type { Lang } from '@/lib/i18n';
import { getRequestCity } from '@/lib/request-city';
import { userHasListingContact } from '@/lib/seller-contact';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Публікація в канал' : 'Публикация в канал',
    description: lang === 'uk' ? 'Оголошення послуг у Telegram-канал' : 'Объявление услуг в Telegram-канал',
    path: '/sell/channel',
    noIndex: true,
    lang,
  });
}

export default async function SellChannelPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const user = await getSessionUser();
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell/channel', lang))}`,
    );
  }
  const defaultCity = (await getRequestCity()) || 'Berlin';
  const hasContact = await userHasListingContact(user.id, 'personal');
  return (
    <div className="tg-container py-6 sm:py-10">
      <ChannelListingEditor lang={lang} defaultCity={defaultCity} hasContact={hasContact} />
    </div>
  );
}

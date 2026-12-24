import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EditProfileForm } from '@/components/EditProfileForm';
import { ChangePasswordForm } from '@/components/ChangePasswordForm';
import { getSessionUser } from '@/lib/session-user';
import { toPublicUrl } from '@/lib/media';
import { pageMetadata } from '@/lib/seo';
import type { Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Редагувати профіль' : 'Редактировать профиль',
    description:
      lang === 'uk'
        ? 'Редагування профілю TradeGround'
        : 'Редактирование профиля TradeGround',
    path: '/profile/edit',
    noIndex: true,
    lang,
  });
}

export default async function EditProfilePage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const user = await getSessionUser();
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile/edit', lang))}`,
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-6 sm:py-10 lg:max-w-3xl">
      <EditProfileForm
        lang={lang}
        initial={{
          firstName: user.firstName || user.name?.split(' ')[0] || '',
          lastName: user.lastName || user.name?.split(' ').slice(1).join(' ') || '',
          phone: user.phone || '',
          email: user.email,
          username: user.username,
          avatarUrl: user.avatar ? toPublicUrl(user.avatar) : null,
          telegramLinked: Boolean(user.telegramId),
        }}
      />
      <div className="mx-auto mt-4 max-w-lg lg:max-w-3xl">
        <ChangePasswordForm lang={lang} />
      </div>
    </div>
  );
}

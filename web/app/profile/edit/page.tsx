import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EditProfileForm } from '@/components/EditProfileForm';
import { getSessionUser } from '@/lib/session-user';
import { toPublicUrl } from '@/lib/media';
import { pageMetadata } from '@/lib/seo';
import type { Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

export const metadata: Metadata = pageMetadata({
  title: 'Редактировать профиль',
  description: 'Редактирование профиля TradeGround',
  path: '/profile/edit',
  noIndex: true,
});

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export default async function EditProfilePage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const user = await getSessionUser();
  if (!user) redirect(`${withLang('/login', lang)}?callbackUrl=/profile/edit`);

  return (
    <div className="tg-container py-6 sm:py-10">
      <EditProfileForm
        lang={lang}
        initial={{
          firstName: user.firstName || user.name?.split(' ')[0] || '',
          lastName: user.lastName || user.name?.split(' ').slice(1).join(' ') || '',
          phone: user.phone || '',
          email: user.email,
          username: user.username,
          avatarUrl: user.avatar ? toPublicUrl(user.avatar) : null,
        }}
      />
    </div>
  );
}

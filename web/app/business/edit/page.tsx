import { redirect } from 'next/navigation';
import { BusinessEditor } from '@/components/BusinessEditor';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { getLocale, type Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export default async function BusinessEditPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const userId = await requireSessionUserId();
  if (userId == null) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/business/edit', lang))}`,
    );
  }

  const profile = await prisma.businessProfile.findUnique({ where: { userId } });

  return (
      <div className="px-2 py-8 sm:px-3 sm:py-10">
        <BusinessEditor
          t={t}
          lang={lang}
          initial={
            profile
              ? {
                  businessName: profile.businessName,
                  category: profile.category,
                  subcategory: profile.subcategory,
                  description: profile.description,
                  city: profile.city,
                  address: profile.address,
                  telegram: profile.telegram,
                  phone: profile.phone,
                  instagram: profile.instagram,
                  website: profile.website,
                  serviceArea: profile.serviceArea,
                }
              : undefined
          }
        />
      </div>
  );
}

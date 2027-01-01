import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BusinessEditor } from '@/components/BusinessEditor';
import { BusinessOwnerReviews } from '@/components/BusinessOwnerReviews';
import { BusinessStatsPanel } from '@/components/BusinessStatsPanel';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { getLocale, type Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { absoluteUrl, pageMetadata } from '@/lib/seo';
import { businessHref } from '@/lib/urls';
import { BusinessPublicLink } from '@/components/BusinessPublicLink';

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Бізнес-профіль' : 'Бизнес-профиль',
    description:
      lang === 'uk'
        ? 'Створення та редагування бізнес-профілю на TradeGround'
        : 'Создание и редактирование бизнес-профиля на TradeGround',
    path: '/business/edit',
    noIndex: true,
    lang,
  });
}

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

  const [profile, listings] = await Promise.all([
    prisma.businessProfile.findUnique({ where: { userId } }),
    prisma.listing.findMany({
      where: {
        userId,
        status: { in: ['active', 'approved', 'pending_moderation'] },
      },
      select: { id: true, title: true, profileType: true },
      orderBy: { id: 'desc' },
      take: 100,
    }),
  ]);

  const showOwnerTools =
    Boolean(profile) &&
    (profile!.subscriptionStatus === 'active' || profile!.subscriptionStatus === 'expired');

  return (
    <div className="tg-container py-6 sm:py-8">
      <BusinessEditor
        t={t}
        lang={lang}
        listings={listings}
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
                serviceRadiusKm: profile.serviceRadiusKm,
                logo: profile.logo,
                coverImage: profile.coverImage,
                subscriptionStatus: profile.subscriptionStatus,
                plan: profile.plan,
                subscriptionEndsAt: profile.subscriptionEndsAt?.toISOString() ?? null,
                subscriptionAutoRenew: profile.subscriptionAutoRenew,
                isPublished: profile.isPublished,
                moderationStatus: profile.moderationStatus,
                rejectionReason: profile.rejectionReason,
                workingHours: profile.workingHours,
                portfolioImages: profile.portfolioImages,
                linkedListingIds: profile.linkedListingIds,
              }
            : undefined
        }
      />
      {profile && profile.subscriptionStatus !== 'draft' ? (
        <div className="mx-auto mt-4 max-w-5xl">
          <BusinessPublicLink
            url={absoluteUrl(withLang(businessHref(profile.id, profile.businessName), lang))}
            lang={lang}
          />
        </div>
      ) : null}
      {showOwnerTools ? (
        <>
          <BusinessStatsPanel lang={lang} />
          <BusinessOwnerReviews lang={lang} />
        </>
      ) : null}
    </div>
  );
}

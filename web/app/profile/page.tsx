import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ProfileCabinet } from '@/components/ProfileCabinet';
import { getSessionUser } from '@/lib/session-user';
import { getUserListingStats, listCatalog, listOwnerCategorySlugs } from '@/lib/listings';
import { WEB_CATEGORIES } from '@/lib/categories';
import { countPublicFavorites } from '@/lib/favorites';
import { getLocale, type Lang } from '@/lib/i18n';
import { logout } from '@/lib/auth-actions';
import { formatMemberSinceMonth, formatOnPlatform } from '@/lib/member-since';
import { pageMetadata } from '@/lib/seo';
import { toPublicUrl } from '@/lib/media';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { businessHref, sellerHref } from '@/lib/urls';
import { getWebBusinessStats } from '@/lib/business-stats';

type PageProps = {
  searchParams?:
    | Promise<{
        lang?: string;
        city?: string;
        status?: string;
        payment?: string;
        promo?: string;
        tab?: string;
        category?: string;
        mode?: string;
        notice?: string;
      }>
    | {
        lang?: string;
        city?: string;
        status?: string;
        payment?: string;
        promo?: string;
        tab?: string;
        category?: string;
        mode?: string;
        notice?: string;
      };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Профіль' : 'Профиль',
    description: lang === 'uk' ? 'Особистий кабінет TradeGround' : 'Личный кабинет TradeGround',
    path: '/profile',
    noIndex: true,
    lang,
  });
}

export default async function ProfilePage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const user = await getSessionUser();
  const cookieMode = (await cookies()).get('tg_profile_mode')?.value;
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile', lang))}`,
    );
  }

  const statusFilter =
    sp?.status === 'active' ||
    sp?.status === 'pending_moderation' ||
    sp?.status === 'sold' ||
    sp?.status === 'deactivated' ||
    sp?.status === 'rejected' ||
    sp?.status === 'expired'
      ? sp.status
      : 'all';

  const hasBusiness = Boolean(user.businessProfile);
  const categoryFilter = WEB_CATEGORIES.some((cat) => cat.slug === sp?.category)
    ? sp?.category
    : undefined;

  const [
    personalListings,
    businessListings,
    personalStats,
    businessStatsCounts,
    businessAnalytics,
    favoriteIds,
    personalCategories,
    personalFilterStats,
  ] = await Promise.all([
    listCatalog({
      lang,
      userId: user.id,
      status: statusFilter,
      categorySlug: categoryFilter,
      limit: 500,
      profileType: hasBusiness ? 'personal' : undefined,
      storedProfileType: true,
    }),
    hasBusiness
      ? listCatalog({
          lang,
          userId: user.id,
          status: 'all',
          limit: 500,
          profileType: 'business',
          storedProfileType: true,
        })
      : Promise.resolve([]),
    getUserListingStats(user.id, hasBusiness ? 'personal' : undefined),
    hasBusiness
      ? getUserListingStats(user.id, 'business')
      : Promise.resolve({
          total: 0,
          active: 0,
          pending: 0,
          sold: 0,
          inactive: 0,
          rejected: 0,
          expired: 0,
          deactivated: 0,
          views: 0,
        }),
    hasBusiness ? getWebBusinessStats(user.id) : Promise.resolve(null),
    countPublicFavorites(user.id),
    listOwnerCategorySlugs(user.id, hasBusiness ? 'personal' : undefined),
    categoryFilter
      ? getUserListingStats(user.id, hasBusiness ? 'personal' : undefined, categoryFilter)
      : Promise.resolve(null),
  ]);

  const displayName =
    user.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email || 'User';
  const avatarUrl = user.avatar ? toPublicUrl(user.avatar) : null;
  const biz = user.businessProfile;
  const publicBusinessHref = biz
    ? withLang(businessHref(biz.id, biz.businessName), lang)
    : null;

  return (
    <ProfileCabinet
      lang={lang}
      t={t}
      userId={user.id}
      displayName={displayName}
      avatarUrl={avatarUrl}
      email={user.email}
      phone={user.phone}
      username={user.username}
      rating={Number(user.reviewsCount || 0) > 0 ? Number(user.rating || 0) : 0}
      reviewsCount={user.reviewsCount || 0}
      balance={Number(user.balance || 0)}
      packagesBalance={user.listingPackagesBalance || 0}
      onPlatform={formatOnPlatform(user.createdAt, lang)}
      sinceMonth={formatMemberSinceMonth(user.createdAt, lang)}
      memberSinceLabel={t.memberSince}
      publicSellerHref={withLang(sellerHref(user.id, displayName), lang)}
      publicBusinessHref={publicBusinessHref}
      logoutAction={logout}
      paymentSuccess={sp?.payment === 'success'}
      notice={sp?.notice}
      promoListingId={sp?.promo ? Number(sp.promo) : undefined}
      scrollToChannel={sp?.tab === 'channel'}
      personalListings={personalListings}
      businessListings={businessListings}
      personalStats={personalStats}
      businessStatsCounts={businessStatsCounts}
      businessAnalytics={
        businessAnalytics || {
          followersCount: 0,
          profileViews: 0,
          listingViews: 0,
          contactClicks: 0,
          activeListings: 0,
          totalListings: 0,
          pendingListings: 0,
          inactiveListings: 0,
          favoritesTotal: 0,
          reviewsCount: 0,
          rating: 0,
        }
      }
      businessProfile={
        biz
          ? {
              id: biz.id,
              businessName: biz.businessName,
              logo: biz.logo ? toPublicUrl(biz.logo) : null,
              description: biz.description,
              city: biz.city,
              plan: biz.plan,
              subscriptionStatus: biz.subscriptionStatus,
              subscriptionEndsAt: biz.subscriptionEndsAt?.toISOString() ?? null,
              subscriptionAutoRenew: biz.subscriptionAutoRenew,
              highlightCreditsRemaining: biz.highlightCreditsRemaining,
              topCreditsRemaining: biz.topCreditsRemaining,
              followersCount: biz.followersCount,
              isPublished: biz.isPublished,
              moderationStatus: biz.moderationStatus,
              rejectionReason: biz.rejectionReason,
            }
          : null
      }
      favoritesCount={favoriteIds}
      statusFilter={statusFilter}
      categoryFilter={categoryFilter || 'all'}
      personalCategories={personalCategories}
      personalFilterStats={personalFilterStats || undefined}
      initialMode={
        sp?.mode === 'business' || cookieMode === 'business'
          ? 'business'
          : cookieMode === 'personal'
            ? 'personal'
            : undefined
      }
    />
  );
}

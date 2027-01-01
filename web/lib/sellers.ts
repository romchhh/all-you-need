import { ensureBusinessModerationColumns, prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import type { Lang } from '@/lib/i18n';
import { listCatalog } from '@/lib/listings';
import { publicListingWhere } from '@/lib/catalog-filters';
import { isBusinessProfilePubliclyVisible } from '@/lib/business-visibility';
import { toPublicUrl } from '@/lib/media';
import { businessHref, sellerHref } from '@/lib/urls';
import type { WebListingCard } from '@/lib/home';

function displayName(user: {
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
}): string {
  if (user.name?.trim()) return user.name.trim();
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (full) return full;
  if (user.username) return `@${user.username}`;
  return 'TradeGround';
}

export type SellerPublicProfile = {
  id: number;
  name: string;
  href: string;
  avatar: string | null;
  username: string | null;
  phone: string | null;
  rating: number;
  reviewsCount: number;
  memberSince: Date;
  city: string | null;
  activeCount: number;
  listings: WebListingCard[];
  business: {
    id: number;
    name: string;
    href: string;
    city: string;
  } | null;
};

export async function getSellerPublicProfile(
  id: number,
  lang: Lang,
  opts?: { limit?: number; offset?: number },
): Promise<SellerPublicProfile | null> {
  try {
    await ensureBusinessModerationColumns();
    const user = await prisma.user.findFirst({
      where: { id, isActive: true },
      select: {
        id: true,
        name: true,
        firstName: true,
        lastName: true,
        username: true,
        avatar: true,
        phone: true,
        rating: true,
        reviewsCount: true,
        createdAt: true,
        businessProfile: {
          select: {
            id: true,
            businessName: true,
            city: true,
            isPublished: true,
            subscriptionStatus: true,
            moderationStatus: true,
          },
        },
      },
    });
    if (!user) return null;

    const name = displayName(user);
    const biz = user.businessProfile;
    const bizVisible = isBusinessProfilePubliclyVisible(biz);
    const publicWhere = {
      AND: [
        publicListingWhere(),
        { userId: user.id },
        ...(bizVisible ? [{ profileType: { not: 'business' } }] : []),
      ],
    };
    const [listings, activeCount, sample] = await Promise.all([
      listCatalog({
        lang,
        userId: user.id,
        status: 'active',
        profileType: bizVisible ? 'personal' : undefined,
        limit: opts?.limit ?? 24,
        offset: opts?.offset ?? 0,
      }).then((rows) => rows.filter((row) => !row.expiresAt || new Date(row.expiresAt) > new Date())),
      prisma.listing.count({ where: publicWhere }),
      prisma.listing.findFirst({
        where: publicWhere,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        select: { location: true },
      }),
    ]);

    const cityRaw = (sample?.location || '').split(',')[0]?.trim() || '';

    return {
      id: user.id,
      name,
      href: sellerHref(user.id, name),
      avatar: user.avatar ? toPublicUrl(user.avatar) : null,
      username: user.username,
      phone: user.phone,
      rating: Number(user.reviewsCount || 0) > 0 ? Number(user.rating ?? 0) : 0,
      reviewsCount: Number(user.reviewsCount ?? 0),
      memberSince: user.createdAt,
      city: cityRaw ? cityLabel(cityRaw, lang) : null,
      activeCount,
      listings,
      business:
        bizVisible && biz
          ? {
              id: biz.id,
              name: biz.businessName,
              href: businessHref(biz.id, biz.businessName),
              city: biz.city ? cityLabel(biz.city, lang) : '—',
            }
          : null,
    };
  } catch (error) {
    console.error('[getSellerPublicProfile]', error);
    return null;
  }
}

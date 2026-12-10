import { prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import type { Lang } from '@/lib/i18n';
import { listCatalog } from '@/lib/listings';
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
): Promise<SellerPublicProfile | null> {
  try {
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
          },
        },
      },
    });
    if (!user) return null;

    const name = displayName(user);
    const [allRows, activeCount, sample] = await Promise.all([
      listCatalog({ lang, userId: user.id, status: 'all', limit: 60 }),
      prisma.listing.count({
        where: { userId: user.id, status: { in: ['active', 'approved'] } },
      }),
      prisma.listing.findFirst({
        where: { userId: user.id, status: { in: ['active', 'approved'] } },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        select: { location: true },
      }),
    ]);

    const listings = allRows.filter(
      (row) => !row.status || row.status === 'active' || row.status === 'approved',
    );

    const cityRaw = (sample?.location || '').split(',')[0]?.trim() || '';
    const biz = user.businessProfile;
    const bizVisible =
      !!biz && (biz.isPublished || biz.subscriptionStatus === 'active');

    return {
      id: user.id,
      name,
      href: sellerHref(user.id, name),
      avatar: user.avatar ? toPublicUrl(user.avatar) : null,
      username: user.username,
      phone: user.phone,
      rating: Number(user.rating ?? 5),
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

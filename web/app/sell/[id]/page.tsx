import { redirect } from 'next/navigation';
import { ListingEditor } from '@/components/ListingEditor';
import { requireSessionUserId } from '@/lib/session-user';
import { userHasPublishedBusiness } from '@/lib/listings';
import { listingContactFlags } from '@/lib/seller-contact';
import { prisma } from '@/lib/prisma';
import { parseImageList, toPublicUrl } from '@/lib/media';
import { getLocale, type Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  params?: Promise<{ id: string }> | { id: string };
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export default async function EditSellPage({ params, searchParams }: PageProps) {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const userId = await requireSessionUserId();
  if (userId == null) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang(`/sell/${p?.id}`, lang))}`,
    );
  }

  const listingId = Number(p?.id);
  const listing = await prisma.listing.findFirst({
    where: { id: listingId, userId },
    select: {
      id: true,
      title: true,
      description: true,
      price: true,
      currency: true,
      isFree: true,
      category: true,
      subcategory: true,
      condition: true,
      location: true,
      autoRenew: true,
      images: true,
      optimizedImages: true,
      profileType: true,
      status: true,
    },
  });
  if (!listing) redirect(withLang('/profile', lang));

  const originalImages = parseImageList(listing.images)
    .map((p) => toPublicUrl(p))
    .filter((u): u is string => !!u);
  const images = originalImages.length
    ? originalImages
    : parseImageList(listing.optimizedImages)
        .map((p) => toPublicUrl(p))
        .filter((u): u is string => !!u);
  const canUseBusiness = await userHasPublishedBusiness(userId);
  const contacts = await listingContactFlags(userId);

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-6 sm:py-8 lg:max-w-5xl">
      <ListingEditor
        t={t}
        lang={lang}
        ownerKey={`user:${userId}`}
        canUseBusiness={canUseBusiness}
        hasPersonalContact={contacts.personal}
        hasBusinessContact={contacts.business}
        initial={{
          id: listing.id,
          title: listing.title,
          description: listing.description,
          price: listing.price,
          currency: listing.currency || 'EUR',
          isFree: listing.isFree,
          category: listing.category,
          subcategory: listing.subcategory,
          location: listing.location,
          condition: listing.condition || 'good',
          autoRenew: listing.autoRenew,
          profileType: listing.profileType,
          images,
          status: listing.status,
        }}
      />
    </div>
  );
}

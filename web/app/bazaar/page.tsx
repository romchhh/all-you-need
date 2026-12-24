import { redirect } from 'next/navigation';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { listingHref } from '@/lib/urls';

type PageProps = {
  searchParams?:
    | Promise<{ listing?: string; q?: string; city?: string }>
    | { listing?: string; q?: string; city?: string };
};

export default async function BazaarAliasPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang = await getRequestLang();
  const listingId = Number(sp?.listing || 0);
  if (Number.isFinite(listingId) && listingId > 0) {
    redirect(withLang(listingHref(listingId, 'listing'), lang));
  }
  const qs = new URLSearchParams();
  if (sp?.q) qs.set('q', sp.q);
  if (sp?.city) qs.set('city', sp.city);
  const query = qs.toString();
  redirect(`${withLang('/search', lang)}${query ? `?${query}` : ''}`);
}

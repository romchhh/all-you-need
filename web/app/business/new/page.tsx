import { redirect } from 'next/navigation';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export default async function BusinessNewPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang = await getRequestLang(sp?.lang);
  redirect(withLang('/business/edit', lang));
}

import { redirect } from 'next/navigation';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export default async function BusinessNewPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang = sp?.lang === 'uk' ? 'uk' : 'ru';
  redirect(`/business/edit?lang=${lang}`);
}

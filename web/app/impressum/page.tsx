import type { Metadata } from 'next';
import { LegalDocument } from '@/components/LegalDocument';
import type { Lang } from '@/lib/i18n';
import { impressumContent } from '@/lib/legal-content';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: 'Impressum',
    description: impressumContent(lang).intro,
    path: '/impressum',
    lang,
  });
}

export default async function ImpressumPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const content = impressumContent(lang);
  return (
    <LegalDocument
      lang={lang}
      title={content.title}
      updated={content.updated}
      intro={content.intro}
      sections={content.sections}
    />
  );
}

import type { Metadata } from 'next';
import { LegalDocument } from '@/components/LegalDocument';
import { getLocale, type Lang } from '@/lib/i18n';
import { termsContent } from '@/lib/legal-content';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  return pageMetadata({
    title: t.footerLegal.terms,
    description: termsContent(lang).intro,
    path: '/terms',
    lang,
  });
}

export default async function TermsPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const content = termsContent(lang);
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

import type { Metadata } from 'next';
import { LegalDocument } from '@/components/LegalDocument';
import { getLocale, type Lang } from '@/lib/i18n';
import { termsContent } from '@/lib/legal-content';
import { pageMetadata } from '@/lib/seo';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = sp?.lang === 'uk' ? 'uk' : 'ru';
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
  const lang: Lang = sp?.lang === 'uk' ? 'uk' : 'ru';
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

import type { Metadata } from 'next';
import { LegalDocument } from '@/components/LegalDocument';
import { getLocale, type Lang } from '@/lib/i18n';
import { privacyContent } from '@/lib/legal-content';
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
    title: t.footerLegal.privacy,
    description: privacyContent(lang).intro,
    path: '/privacy',
    lang,
  });
}

export default async function PrivacyPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const content = privacyContent(lang);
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

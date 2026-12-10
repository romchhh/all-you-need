import type { Metadata } from 'next';
import { getLocale, type Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { pageMetadata } from '@/lib/seo';
import {
  companyAddress,
  companyPhone,
  facebookUrl,
  instagramUrl,
  supportEmail,
  telegramUrl,
} from '@/lib/site';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  return pageMetadata({
    title: t.footerNav.contacts,
    description: `${t.footerNav.contacts} TradeGround`,
    path: '/contacts',
    lang,
  });
}

export default async function ContactsPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const uk = lang === 'uk';

  const rows = [
    { label: 'Email', value: supportEmail(), href: `mailto:${supportEmail()}` },
    { label: uk ? 'Телефон' : 'Телефон', value: companyPhone(), href: `tel:${companyPhone().replace(/\s/g, '')}` },
    { label: 'Telegram', value: telegramUrl().replace('https://', ''), href: telegramUrl() },
    { label: 'Instagram', value: 'Instagram', href: instagramUrl() },
    { label: 'Facebook', value: 'Facebook', href: facebookUrl() },
    { label: uk ? 'Адреса' : 'Адрес', value: companyAddress() },
  ];

  return (
    <article className="tg-container py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[36px]">
          {t.footerNav.contacts}
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[var(--tg-muted)]">
          {uk
            ? 'Напишіть нам — відповімо щодо оголошень, бізнесу та технічних питань.'
            : 'Напишите нам — ответим по объявлениям, бизнесу и техническим вопросам.'}
        </p>

        <ul className="mt-8 divide-y divide-[var(--tg-border)] border-y border-[var(--tg-border)]">
          {rows.map((row) => (
            <li key={row.label} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-[var(--tg-muted)]">
                {row.label}
              </span>
              {row.href ? (
                <a
                  href={row.href}
                  target={row.href.startsWith('http') ? '_blank' : undefined}
                  rel={row.href.startsWith('http') ? 'noreferrer' : undefined}
                  className="text-[15px] font-medium text-[var(--tg-ink)] hover:underline"
                >
                  {row.value}
                </a>
              ) : (
                <span className="text-[15px] text-[var(--tg-ink)]">{row.value}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

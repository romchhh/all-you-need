import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { telegramUrl } from '@/lib/site';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  return pageMetadata({
    title: t.footerNav.about,
    description: t.footerTagline,
    path: '/about',
    lang,
  });
}

export default async function AboutPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const uk = lang === 'uk';

  return (
    <article className="tg-container py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[36px]">
          {t.footerNav.about}
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-[var(--tg-muted)]">{t.footerTagline}</p>

        <div className="mt-8 space-y-5 text-[15px] leading-relaxed text-[#4b5563]">
          <p>
            {uk
              ? 'TradeGround — маркетплейс оголошень і бізнес-профілів для життя в Німеччині. Купуйте й продавайте товари, знаходьте послуги та компанії поруч із вами.'
              : 'TradeGround — маркетплейс объявлений и бизнес-профилей для жизни в Германии. Покупайте и продавайте товары, находите услуги и компании рядом с вами.'}
          </p>
          <p>
            {uk
              ? 'Платформа доступна у веб-версії та в Telegram Mini App — один акаунт, одна база оголошень.'
              : 'Платформа доступна в веб-версии и в Telegram Mini App — один аккаунт, одна база объявлений.'}
          </p>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href={withLang('/', lang)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tg-lime)] px-5 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)]"
          >
            <span className="text-[var(--tg-ink)]">{t.footerStart}</span>
            <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
          </Link>
          <a
            href={telegramUrl()}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] px-5 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)]"
          >
            {t.footerOpenTelegram}
          </a>
        </div>
      </div>
    </article>
  );
}

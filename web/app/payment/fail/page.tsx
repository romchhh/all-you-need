import type { Metadata } from 'next';
import Link from 'next/link';
import { CircleAlert } from 'lucide-react';
import { getLocale, type Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { pageMetadata } from '@/lib/seo';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Оплату не завершено' : 'Оплата не завершена',
    description: lang === 'uk' ? 'Платіж не пройшов' : 'Платёж не прошёл',
    path: '/payment/fail',
    noIndex: true,
    lang,
  });
}

export default async function PaymentFailPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const uk = lang === 'uk';
  const t = getLocale(lang);

  return (
    <div className="relative flex min-h-[70vh] items-center justify-center px-2 py-10 sm:px-3 sm:py-14">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,_rgba(255,200,180,0.22),_transparent_65%)]"
        aria-hidden
      />
      <section className="relative w-full max-w-[420px] rounded-[24px] border border-[var(--tg-border)] bg-white p-8 text-center shadow-[0_24px_60px_-40px_rgba(0,0,0,0.35)]">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
          <CircleAlert size={26} aria-hidden />
        </div>
        <h1 className="text-[24px] font-bold tracking-tight text-[var(--tg-ink)]">
          {uk ? 'Оплату не завершено' : 'Оплата не завершена'}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--tg-muted)]">
          {uk
            ? 'Платіж скасовано або не пройшов. Спробуйте ще раз з профілю — кошти не списано.'
            : 'Платёж отменён или не прошёл. Попробуйте ещё раз из профиля — средства не списаны.'}
        </p>
        <div className="mt-8 flex flex-col gap-2">
          <Link
            href={withLang('/profile', lang)}
            className="tg-btn-lime justify-center px-5 py-3.5 text-[14px]"
          >
            {t.profile}
          </Link>
          <Link
            href={withLang('/', lang)}
            className="rounded-full border border-[var(--tg-border)] px-5 py-3 text-[13px] font-medium text-[var(--tg-ink)]"
          >
            {uk ? 'На головну' : 'На главную'}
          </Link>
        </div>
      </section>
    </div>
  );
}

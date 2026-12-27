import type { Metadata } from 'next';
import { getLocale, type Lang } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { pageMetadata } from '@/lib/seo';
import { PaymentSuccessClient } from '@/components/PaymentSuccessClient';

type PageProps = {
  searchParams?:
    | Promise<{ lang?: string; type?: string; invoiceId?: string; ref?: string }>
    | { lang?: string; type?: string; invoiceId?: string; ref?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Оплата' : 'Оплата',
    description: lang === 'uk' ? 'Статус оплати' : 'Статус оплаты',
    path: '/payment/success',
    noIndex: true,
    lang,
  });
}

export default async function PaymentSuccessPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const uk = lang === 'uk';
  const t = getLocale(lang);
  const type = String(sp?.type || 'balance');
  const invoiceId = sp?.invoiceId ? String(sp.invoiceId) : null;
  const paymentRef = sp?.ref ? String(sp.ref) : null;

  return (
    <div className="relative flex min-h-[70vh] items-center justify-center px-2 py-10 sm:px-3 sm:py-14">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,_rgba(200,230,160,0.28),_transparent_65%)]"
        aria-hidden
      />
      <PaymentSuccessClient
        lang={lang}
        invoiceId={invoiceId}
        paymentRef={paymentRef}
        type={type}
        profileLabel={t.profile}
        homeLabel={uk ? 'На головну' : 'На главную'}
      />
    </div>
  );
}

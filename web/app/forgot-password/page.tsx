import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/ForgotPasswordForm';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const uk = lang === 'uk';
  return pageMetadata({
    title: uk ? 'Скидання пароля' : 'Сброс пароля',
    description: uk ? 'Відновлення доступу до TradeGround' : 'Восстановление доступа к TradeGround',
    path: '/forgot-password',
    noIndex: true,
    lang,
  });
}

export default async function ForgotPasswordPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);

  return (
    <div className="relative flex min-h-[70vh] items-center justify-center px-2 py-10 sm:px-3 sm:py-14">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,_rgba(200,230,160,0.28),_transparent_65%)]"
        aria-hidden
      />
      <section className="relative w-full max-w-[420px]">
        <div className="rounded-[24px] border border-[var(--tg-border)] bg-white p-6 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.35)] sm:rounded-[28px] sm:p-10">
          <ForgotPasswordForm t={t} lang={lang} />
        </div>
      </section>
    </div>
  );
}

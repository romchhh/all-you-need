import type { Metadata } from 'next';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { safeCallbackPath } from '@/lib/safe-callback';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?:
    | Promise<{ lang?: string; callbackUrl?: string }>
    | { lang?: string; callbackUrl?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  return pageMetadata({
    title: t.loginTitle,
    description: t.loginHint,
    path: '/login',
    noIndex: true,
    lang,
  });
}

export default async function LoginPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const callbackUrl =
    safeCallbackPath(sp?.callbackUrl, withLang('/', lang));

  const session = await auth();
  if (session?.user) redirect(callbackUrl);

  return (
    <div className="relative flex min-h-[70vh] items-center justify-center px-2 py-10 sm:px-3 sm:py-14">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,_rgba(200,230,160,0.28),_transparent_65%)]"
        aria-hidden
      />
      <section className="login-reveal relative w-full max-w-[420px]">
        <div className="rounded-[24px] border border-[var(--tg-border)] bg-white p-6 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.35)] sm:rounded-[28px] sm:p-10">
          <div className="mb-6 text-center">
            <h1 className="text-[26px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[28px]">
              {t.loginTitle}
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--tg-muted)]">{t.loginHint}</p>
          </div>
          <LoginForm t={t} callbackUrl={callbackUrl} lang={lang} />
        </div>
      </section>
    </div>
  );
}

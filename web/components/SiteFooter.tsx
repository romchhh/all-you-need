import Link from 'next/link';
import { ArrowDownLeft, Instagram } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';
import { instagramUrl, telegramUrl } from '@/lib/site';

function TelegramIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M21.8 4.3c.3-.1.6 0 .7.3.1.2.1.5 0 .7l-3.1 14.3c-.1.4-.4.6-.8.6-.2 0-.4-.1-.6-.2l-4.4-3.3-2.3 2.2c-.2.2-.5.3-.7.2-.2-.1-.3-.3-.3-.5v-3.7l8.3-7.5c.2-.2.1-.4-.2-.3l-10.3 6.5-4.1-1.3c-.4-.1-.5-.5-.3-.8.1-.2.2-.3.4-.3L21.8 4.3z" />
    </svg>
  );
}

export function SiteFooter({ lang, t }: { lang: Lang; t: WebLocale }) {
  const botUrl = telegramUrl();
  const igUrl = instagramUrl();
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&color=E5E5E4&bgcolor=1F211E&data=${encodeURIComponent(botUrl)}`;
  const L = (path: string) => withLang(path, lang);

  return (
    <footer className="mt-8 bg-white pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:mt-12 md:pb-0">
      <div className="rounded-t-[22px] bg-[var(--tg-footer)] pb-5 pt-6 text-white sm:rounded-t-[28px] sm:pt-7">
        <div className="tg-container">
          <div className="flex flex-col items-center text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-dark.svg"
              alt="TradeGround"
              className="h-12 w-auto sm:h-14 xl:h-[5.625rem] xl:w-[17.625rem] xl:object-contain"
            />
            <p className="mt-2.5 max-w-lg text-[13px] leading-snug text-white sm:text-[14px]">
              {t.footerTagline}
            </p>
            <Link
              href={L('/')}
              className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[12px] font-semibold text-[var(--tg-ink)]"
            >
              <span className="text-[var(--tg-ink)]">{t.footerStart}</span>
              <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" stroke="currentColor" aria-hidden />
            </Link>
          </div>

          <div className="mt-6 flex flex-col gap-5 border-t border-[var(--tg-footer-line)] pt-5 sm:mt-7 lg:flex-row lg:items-center lg:justify-between">
            <nav className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-[12px] text-[var(--tg-footer-nav)] lg:justify-start">
              <Link href={L('/')} className="hover:text-white">
                {t.footerNav.site}
              </Link>
              <Link href={L('/about')} className="hover:text-white">
                {t.footerNav.about}
              </Link>
              <Link href={L('/businesses')} className="hover:text-white">
                {t.footerNav.business}
              </Link>
              <Link href={L('/contacts')} className="hover:text-white">
                {t.footerNav.contacts}
              </Link>
              <Link href={L('/help')} className="hover:text-white">
                {t.footerNav.help}
              </Link>
            </nav>

            <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center">
              <div className="inline-flex rounded-lg border border-[var(--tg-footer-qr-border)] bg-[var(--tg-footer-qr)] p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrSrc} alt="QR" width={64} height={64} className="h-16 w-16" />
              </div>
              <div className="max-w-[220px] text-center sm:text-left">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white">
                  {t.footerPhoneTitle}
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-[var(--tg-footer-muted)]">
                  {t.footerPhoneHint}
                </p>
                <a
                  href={botUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--tg-lime)] px-3 py-1.5 text-[12px] font-semibold text-[var(--tg-ink)]"
                >
                  <span className="text-[var(--tg-ink)]">{t.footerOpenTelegram}</span>
                  <ArrowDownLeft size={12} className="text-[var(--tg-ink)]" stroke="currentColor" aria-hidden />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[var(--tg-footer)] pb-5">
        <div className="tg-container flex flex-col gap-3 border-t border-[var(--tg-footer-line)] pt-3.5 text-[11px] text-[var(--tg-footer-muted)] lg:flex-row lg:items-center lg:justify-between">
          <p className="text-center lg:text-left">{t.footerCopy}</p>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5">
            <Link href={L('/rules')} className="hover:text-white">
              {t.footerLegal.rules}
            </Link>
            <Link href={L('/terms')} className="hover:text-white">
              {t.footerLegal.terms}
            </Link>
            <Link href={L('/privacy')} className="hover:text-white">
              {t.footerLegal.privacy}
            </Link>
            <Link href={L('/impressum')} className="hover:text-white">
              Impressum
            </Link>
          </div>
          <div className="flex items-center justify-center gap-1.5 lg:justify-end">
            <a
              href={igUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--tg-footer-social-border)] bg-[var(--tg-footer)] text-white hover:border-white/40"
              aria-label="Instagram"
            >
              <Instagram size={13} />
            </a>
            <a
              href={botUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--tg-footer-social-border)] bg-[var(--tg-footer)] text-white hover:border-white/40"
              aria-label="Telegram"
            >
              <TelegramIcon />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

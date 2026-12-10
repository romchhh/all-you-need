import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale } from '@/lib/i18n';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

export const metadata: Metadata = {
  title: '404',
  robots: { index: false, follow: true },
};

export default async function NotFound() {
  const lang = await getRequestLang();
  const uk = lang === 'uk';
  const t = getLocale(lang);

  return (
    <div className="tg-container flex min-h-[60vh] flex-col items-start justify-center py-16">
      <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--tg-muted)]">
        404
      </p>
      <h1 className="mt-3 text-[32px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[40px]">
        {uk ? 'Сторінку не знайдено' : 'Страница не найдена'}
      </h1>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[var(--tg-muted)]">
        {uk
          ? 'Такої сторінки немає або оголошення вже знято. Поверніться на головну або перегляньте категорії.'
          : 'Такой страницы нет или объявление уже снято. Вернитесь на главную или посмотрите категории.'}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={withLang('/', lang)} className="tg-btn-lime px-5 py-3 text-[14px]">
          <span className="text-[var(--tg-ink)]">{uk ? 'На головну' : 'На главную'}</span>
          <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
        </Link>
        <Link
          href={withLang('/categories', lang)}
          className="inline-flex items-center rounded-full border border-[var(--tg-border)] px-5 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
        >
          {t.allCategories}
        </Link>
        <Link
          href={withLang('/search', lang)}
          className="inline-flex items-center rounded-full border border-[var(--tg-border)] px-5 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
        >
          {uk ? 'Пошук' : 'Поиск'}
        </Link>
      </div>
    </div>
  );
}

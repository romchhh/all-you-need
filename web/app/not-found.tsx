import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Страница не найдена',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="tg-container flex min-h-[60vh] flex-col items-start justify-center py-16">
      <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--tg-muted)]">
        404
      </p>
      <h1 className="mt-3 text-[32px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[40px]">
        Страница не найдена
      </h1>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[var(--tg-muted)]">
        Такой страницы нет или объявление уже снято. Вернитесь на главную или
        посмотрите категории.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="tg-btn-lime px-5 py-3 text-[14px]">
          <span className="text-[var(--tg-ink)]">На главную</span>
          <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
        </Link>
        <Link
          href="/categories"
          className="inline-flex items-center rounded-full border border-[var(--tg-border)] px-5 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
        >
          Все категории
        </Link>
        <Link
          href="/search"
          className="inline-flex items-center rounded-full border border-[var(--tg-border)] px-5 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
        >
          Поиск
        </Link>
      </div>
    </div>
  );
}

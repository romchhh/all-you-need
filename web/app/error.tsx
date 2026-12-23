'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { langFromPathname, withLang } from '@/lib/locale-path';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname() || '/';
  const lang = langFromPathname(pathname) || 'ru';
  const uk = lang === 'uk';

  return (
    <div className="tg-container flex min-h-[50vh] flex-col items-start justify-center py-16">
      <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--tg-muted)]">
        {uk ? 'Помилка' : 'Ошибка'}
      </p>
      <h1 className="mt-3 text-[32px] font-bold tracking-tight text-[var(--tg-ink)]">
        {uk ? 'Не вдалося завантажити сторінку' : 'Не удалось загрузить страницу'}
      </h1>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[var(--tg-muted)]">
        {uk
          ? 'Спробуйте ще раз або поверніться до каталогу.'
          : 'Попробуйте ещё раз или вернитесь в каталог.'}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="tg-btn-lime px-5 py-3 text-[14px]"
        >
          <span className="text-[var(--tg-ink)]">{uk ? 'Спробувати знову' : 'Попробовать снова'}</span>
        </button>
        <Link
          href={withLang('/', lang)}
          className="inline-flex items-center rounded-full border border-[var(--tg-border)] px-5 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
        >
          {uk ? 'На головну' : 'На главную'}
        </Link>
      </div>
    </div>
  );
}

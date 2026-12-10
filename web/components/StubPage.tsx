import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';

export function StubPage({
  title,
  description,
  lang,
}: {
  title: string;
  description: string;
  lang: Lang;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col items-start justify-center px-5 py-16">
      <Link
        href={withLang('/', lang)}
        className="mb-8 inline-flex items-center gap-2 text-[13px] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
      >
        <ArrowLeft size={16} aria-hidden />
        TradeGround
      </Link>
      <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">{title}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-[var(--tg-muted)]">{description}</p>
      <Link
        href={withLang('/', lang)}
        className="mt-8 inline-flex rounded-full bg-[var(--tg-lime)] px-5 py-3 text-[13px] font-semibold text-[var(--tg-ink)]"
      >
        ← Home
      </Link>
    </div>
  );
}

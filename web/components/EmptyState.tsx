import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';

export function EmptyState({
  title,
  hint,
  href,
  cta,
}: {
  title: string;
  hint?: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-[22px] bg-[var(--tg-surface)] px-5 py-12 text-center sm:min-h-[220px]">
      <p className="text-[15px] font-semibold text-[var(--tg-ink)]">{title}</p>
      {hint ? <p className="mt-1 max-w-sm text-[13px] text-[var(--tg-muted)]">{hint}</p> : null}
      {href && cta ? (
        <Link
          href={href}
          className="tg-btn-lime mt-4 inline-flex h-11 px-4 text-[13px]"
        >
          {cta}
          <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

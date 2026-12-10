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
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#d8dcd2] bg-[#f7f8f4] px-5 py-10 text-center sm:min-h-[220px]">
      <p className="text-[15px] font-semibold text-[var(--tg-ink)]">{title}</p>
      {hint ? <p className="mt-1 max-w-sm text-[13px] text-[var(--tg-muted)]">{hint}</p> : null}
      {href && cta ? (
        <Link
          href={href}
          className="mt-4 inline-flex items-center gap-1 rounded-full bg-[var(--tg-lime-soft)] px-4 py-2 text-[13px] font-semibold text-[var(--tg-ink)]"
        >
          {cta}
          <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

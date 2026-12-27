import Link from 'next/link';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';

export type LegalSection = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
};

export function LegalDocument({
  lang,
  title,
  updated,
  intro,
  sections,
}: {
  lang: Lang;
  title: string;
  updated: string;
  intro?: string;
  sections: LegalSection[];
}) {
  return (
    <article className="tg-container py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <p className="text-[13px] text-[var(--tg-muted)]">
          <Link href={withLang('/', lang)} className="hover:text-[var(--tg-ink)]">
            TradeGround
          </Link>
          <span className="mx-2">/</span>
          <span className="text-[var(--tg-ink)]">{title}</span>
        </p>
        <h1 className="mt-4 text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[36px]">
          {title}
        </h1>
        <p className="mt-2 text-[13px] text-[var(--tg-muted)]">{updated}</p>
        {intro ? (
          <p className="mt-6 text-[15px] leading-relaxed text-[var(--tg-muted)]">{intro}</p>
        ) : null}

        <div className="mt-8 space-y-8">
          {sections.map((section) => (
            <section key={section.title} className="border-t border-[var(--tg-border)] pt-6">
              <h2 className="text-[18px] font-semibold text-[var(--tg-ink)]">{section.title}</h2>
              <div className="mt-3 space-y-3 text-[14px] leading-relaxed text-[var(--tg-muted)]">
                {section.paragraphs.map((p) => (
                  <p key={p.slice(0, 48)}>{p}</p>
                ))}
                {section.bullets?.length ? (
                  <ul className="list-disc space-y-1.5 pl-5">
                    {section.bullets.map((b) => (
                      <li key={b.slice(0, 48)}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}

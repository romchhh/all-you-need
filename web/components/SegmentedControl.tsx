'use client';

import Link from 'next/link';

type Option<T extends string> = {
  value: T;
  label: string;
  /** If set, renders as Link (for server-driven filters). */
  href?: string;
};

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange?: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
  /** Stretch options to fill container width. `'mobile'` = only below md. */
  fullWidth?: boolean | 'mobile';
};

/** Shared pill segmented control — matches homepage «Для вас / Новые». */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className = '',
  size = 'md',
  fullWidth = false,
}: Props<T>) {
  const pad = size === 'sm' ? 'p-0.5' : 'p-1';
  const btnPad =
    size === 'sm'
      ? 'px-3 py-1.5 text-[12px] sm:px-3.5'
      : 'px-4 py-1.5 text-[13px] sm:px-5 sm:py-2 sm:text-[14px]';
  const stretchAlways = fullWidth === true;
  const stretchMobile = fullWidth === 'mobile';

  function itemClass(active: boolean) {
    const stretch = stretchAlways
      ? 'min-w-0 flex-1 text-center'
      : stretchMobile
        ? 'min-w-0 flex-1 text-center md:flex-none'
        : '';
    return `${btnPad} ${stretch} rounded-full font-medium transition-colors duration-200 ${
      active
        ? 'bg-[var(--tg-ink)] text-white shadow-sm'
        : 'bg-transparent text-[var(--tg-ink)] hover:bg-black/[0.03]'
    }`;
  }

  return (
    <div
      role="tablist"
      className={`inline-flex max-w-full items-center rounded-full bg-[#F2F2F2] ${pad} ${
        stretchAlways
          ? 'w-full'
          : stretchMobile
            ? 'w-full self-stretch md:w-fit md:self-start'
            : 'w-fit self-start'
      } ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        if (option.href) {
          return (
            <Link
              key={option.value}
              href={option.href}
              role="tab"
              aria-selected={active}
              className={itemClass(active)}
            >
              {option.label}
            </Link>
          );
        }
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange?.(option.value)}
            className={itemClass(active)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

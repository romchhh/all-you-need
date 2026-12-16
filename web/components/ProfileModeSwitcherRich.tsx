'use client';

export type ProfileViewMode = 'personal' | 'business';

type Props = {
  mode: ProfileViewMode;
  onChange: (mode: ProfileViewMode) => void;
  personalName: string;
  personalAvatar?: string | null;
  businessName: string;
  businessLogo?: string | null;
  businessStatusLabel?: string | null;
  lang: string;
  className?: string;
};

export function ProfileModeSwitcherRich({
  mode,
  onChange,
  personalName,
  personalAvatar,
  businessName,
  businessLogo,
  businessStatusLabel,
  lang,
  className = '',
}: Props) {
  const uk = lang === 'uk';
  const isBusiness = mode === 'business';

  return (
    <div
      role="tablist"
      aria-label={uk ? 'Режим профілю' : 'Режим профиля'}
      className={`relative grid grid-cols-2 gap-1 rounded-[18px] bg-[var(--tg-surface)] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] ring-1 ring-black/[0.04] ${className}`}
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-[14px] bg-[var(--tg-lime)] shadow-[0_4px_12px_rgba(49,59,42,0.14)] transition-transform duration-300 ease-out ${
          isBusiness ? 'translate-x-[calc(100%+0.25rem)]' : 'translate-x-0'
        }`}
      />

      <button
        type="button"
        role="tab"
        aria-selected={!isBusiness}
        onClick={() => onChange('personal')}
        className={`relative z-10 flex min-w-0 items-center gap-2.5 rounded-[14px] px-2.5 py-2.5 text-left transition-colors ${
          !isBusiness ? 'text-[var(--tg-ink)]' : 'text-[var(--tg-muted)] hover:bg-white/40'
        }`}
      >
        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#ddd] ring-2 ring-white/80">
          {personalAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={personalAvatar} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[var(--tg-olive)] text-xs font-bold text-white">
              {personalName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <span className="min-w-0 truncate text-[13px] font-semibold leading-tight">
          {personalName}
          <span
            className={`mt-0.5 block text-[11px] font-medium ${
              !isBusiness ? 'text-[var(--tg-ink)]/65' : 'text-[var(--tg-muted)]'
            }`}
          >
            {uk ? 'Особистий' : 'Личный'}
          </span>
        </span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={isBusiness}
        onClick={() => onChange('business')}
        className={`relative z-10 flex min-w-0 items-center gap-2.5 rounded-[14px] px-2.5 py-2.5 text-left transition-colors ${
          isBusiness ? 'text-[var(--tg-ink)]' : 'text-[var(--tg-muted)] hover:bg-white/40'
        }`}
      >
        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-[var(--tg-header)] ring-2 ring-white/80">
          {businessLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={businessLogo} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[var(--tg-lime)]">
              {businessName.charAt(0)}
            </div>
          )}
        </div>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-tight">
          {businessName}
          <span
            className={`mt-0.5 block truncate text-[11px] font-medium ${
              isBusiness ? 'text-[var(--tg-ink)]/65' : 'text-[var(--tg-muted)]'
            }`}
          >
            {businessStatusLabel || (uk ? 'Бізнес' : 'Бизнес')}
          </span>
        </span>
      </button>
    </div>
  );
}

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
      className={`relative grid grid-cols-2 gap-1 rounded-2xl bg-[var(--tg-surface)] p-1.5 ${className}`}
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl bg-[var(--tg-lime)] shadow-sm transition-transform duration-300 ease-out ${
          isBusiness ? 'translate-x-[calc(100%+0.25rem)]' : 'translate-x-0'
        }`}
      />

      <button
        type="button"
        role="tab"
        aria-selected={!isBusiness}
        onClick={() => onChange('personal')}
        className={`relative z-10 flex min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors ${
          !isBusiness ? 'text-[var(--tg-ink)]' : 'text-[var(--tg-muted)] hover:bg-white/50'
        }`}
      >
        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-[#ddd]">
          {personalAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={personalAvatar} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[var(--tg-olive)] text-xs font-bold text-white">
              {personalName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <span className="min-w-0 truncate text-xs font-semibold">
          {personalName}
          <span
            className={`block text-[10px] font-medium ${
              !isBusiness ? 'text-[var(--tg-ink)]/70' : 'text-[var(--tg-muted)]'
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
        className={`relative z-10 flex min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors ${
          isBusiness ? 'text-[var(--tg-ink)]' : 'text-[var(--tg-muted)] hover:bg-white/50'
        }`}
      >
        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-[var(--tg-header)]">
          {businessLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={businessLogo} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[var(--tg-lime)]">
              {businessName.charAt(0)}
            </div>
          )}
        </div>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">
          {businessName}
          <span
            className={`block truncate text-[10px] font-medium ${
              isBusiness ? 'text-[var(--tg-ink)]/70' : 'text-[var(--tg-muted)]'
            }`}
          >
            {businessStatusLabel || (uk ? 'Бізнес' : 'Бизнес')}
          </span>
        </span>
      </button>
    </div>
  );
}

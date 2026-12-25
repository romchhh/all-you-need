'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function BusinessVisibilityButton({
  published,
  lang,
}: {
  published: boolean;
  lang: string;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch('/api/business-profile/visibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: !published }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void toggle()}
      className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[var(--tg-border)] px-4 text-[13px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
    >
      {published
        ? uk
          ? 'Приховати профіль'
          : 'Скрыть профиль'
        : uk
          ? 'Опублікувати знову'
          : 'Опубликовать снова'}
    </button>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function BusinessVisibilityButton({
  published,
  moderationStatus,
  lang,
}: {
  published: boolean;
  moderationStatus?: string | null;
  lang: string;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/business-profile/visibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: !published }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error ||
            (uk ? 'Не вдалося змінити видимість профілю' : 'Не удалось изменить видимость профиля'),
        );
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося змінити видимість профілю' : 'Не удалось изменить видимость профиля');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void toggle()}
        className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[var(--tg-border)] px-4 text-[13px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
      >
        {busy
          ? uk
            ? 'Оновлюємо…'
            : 'Обновляем…'
          : published
            ? uk
              ? 'Приховати профіль'
              : 'Скрыть профиль'
            : moderationStatus === 'rejected'
              ? uk
                ? 'Надіслати на модерацію'
                : 'Отправить на модерацию'
              : uk
                ? 'Опублікувати знову'
                : 'Опубликовать снова'}
      </button>
      {error ? <p className="mt-2 text-[12px] leading-snug text-red-600">{error}</p> : null}
    </div>
  );
}

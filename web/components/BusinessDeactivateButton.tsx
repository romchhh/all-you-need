'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function BusinessDeactivateButton({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function deactivate() {
    const ok = window.confirm(
      uk
        ? 'Деактивувати бізнес-профіль? Вітрина сховається, а оголошення повернуться в особистий профіль.'
        : 'Деактивировать бизнес-профиль? Витрина скроется, а объявления вернутся в личный профиль.',
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch('/api/business-profile/deactivate', { method: 'POST' });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void deactivate()}
      className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-red-200 px-4 py-2.5 text-[13px] font-semibold text-red-600 disabled:opacity-60"
    >
      {uk ? 'Деактивувати бізнес-профіль' : 'Деактивировать бизнес-профиль'}
    </button>
  );
}

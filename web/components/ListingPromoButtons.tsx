'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PROMOTION_PRICES, type PromotionType } from '@/lib/payments/paymentConstants';

export function ListingPromoButtons({
  listingId,
  lang,
}: {
  listingId: number;
  lang: string;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [method, setMethod] = useState<'balance' | 'direct'>('direct');

  async function buy(promotionType: PromotionType) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/listings/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, promotionType, paymentMethod: method, lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
        return;
      }
      if (data.pageUrl) {
        window.location.href = data.pageUrl;
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  const labels: Record<PromotionType, string> = {
    highlighted: uk ? `Виділення €${PROMOTION_PRICES.highlighted.price}` : `Выделение €${PROMOTION_PRICES.highlighted.price}`,
    top_category: uk ? `ТОП €${PROMOTION_PRICES.top_category.price}` : `ТОП €${PROMOTION_PRICES.top_category.price}`,
    vip: `VIP €${PROMOTION_PRICES.vip.price}`,
  };

  return (
    <div className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] p-2.5">
      <p className="px-1 text-[11px] font-semibold text-[var(--tg-olive)]">
        {uk ? 'Реклама (7 днів)' : 'Реклама (7 дней)'}
      </p>
      <div className="mt-1 flex gap-2 px-1 text-[10px]">
        <label className="inline-flex items-center gap-1">
          <input type="radio" checked={method === 'direct'} onChange={() => setMethod('direct')} />
          MonoPay
        </label>
        <label className="inline-flex items-center gap-1">
          <input type="radio" checked={method === 'balance'} onChange={() => setMethod('balance')} />
          {uk ? 'Баланс' : 'Баланс'}
        </label>
      </div>
      <div className="mt-1.5 grid gap-1">
        {(Object.keys(PROMOTION_PRICES) as PromotionType[]).map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            onClick={() => void buy(key)}
            className="rounded-full bg-white px-2 py-1.5 text-[11px] font-semibold text-[var(--tg-ink)] ring-1 ring-[var(--tg-border)] disabled:opacity-50"
          >
            {labels[key]}
          </button>
        ))}
      </div>
      {error ? <p className="mt-1 px-1 text-[10px] text-red-600">{error}</p> : null}
    </div>
  );
}

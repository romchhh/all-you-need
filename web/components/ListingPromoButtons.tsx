'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PROMOTION_PRICES, type PromotionType } from '@/lib/payments/paymentConstants';

type PricingRow = {
  kind?: string;
  price?: number;
  basePrice?: number;
  discounted?: boolean;
  discountPercent?: number | null;
  creditType?: string;
};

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
  const [pricing, setPricing] = useState<Record<string, PricingRow> | null>(null);
  const [credits, setCredits] = useState<{ highlight: number; top: number } | null>(null);

  useEffect(() => {
    void fetch(`/api/listings/promotions?listingId=${listingId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.pricing) setPricing(data.pricing);
        if (data.credits) setCredits(data.credits);
      })
      .catch(() => undefined);
  }, [listingId]);

  function labelFor(key: PromotionType): string {
    const row = pricing?.[key];
    const base = PROMOTION_PRICES[key].price;
    if (row?.kind === 'credit') {
      return key === 'highlighted'
        ? uk
          ? 'Виділення · кредит'
          : 'Выделение · кредит'
        : uk
          ? 'ТОП · кредит'
          : 'ТОП · кредит';
    }
    const price = row?.price ?? base;
    const name =
      key === 'highlighted'
        ? uk
          ? 'Виділення'
          : 'Выделение'
        : key === 'top_category'
          ? 'ТОП'
          : 'VIP';
    if (row?.discounted) {
      return `${name} €${price} (−${row.discountPercent}%)`;
    }
    return `${name} €${price}`;
  }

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
      // refresh pricing/credits
      const again = await fetch(`/api/listings/promotions?listingId=${listingId}`).then((r) =>
        r.json(),
      );
      if (again.pricing) setPricing(again.pricing);
      if (again.credits) setCredits(again.credits);
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] p-2.5">
      <p className="px-1 text-[11px] font-semibold text-[var(--tg-olive)]">
        {uk ? 'Реклама (7 днів)' : 'Реклама (7 дней)'}
      </p>
      {credits ? (
        <p className="mt-0.5 px-1 text-[10px] text-[var(--tg-muted)]">
          {uk ? 'Кредити Pro:' : 'Кредиты Pro:'} highlight {credits.highlight} · top {credits.top}
        </p>
      ) : null}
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
            {labelFor(key)}
          </button>
        ))}
      </div>
      {error ? <p className="mt-1 px-1 text-[10px] text-red-600">{error}</p> : null}
    </div>
  );
}

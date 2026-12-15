'use client';

import { useEffect, useState } from 'react';

type History = {
  transactions: Array<{
    id: number;
    type: string;
    amount: number;
    description: string | null;
    createdAt: string;
    status: string;
  }>;
  packages: Array<{
    id: number;
    packageType: string;
    listingsCount: number;
    price: number;
    status: string;
    createdAt: string;
  }>;
  promotions: Array<{
    id: number;
    listingId: number | null;
    promotionType: string;
    price: number;
    status: string;
    createdAt: string;
  }>;
};

export function WalletHistory({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [data, setData] = useState<History | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    void fetch('/api/user/wallet-history')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, [open]);

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-[13px] font-semibold text-[var(--tg-olive)] hover:underline"
      >
        {open
          ? uk
            ? 'Сховати історію'
            : 'Скрыть историю'
          : uk
            ? 'Історія балансу та покупок'
            : 'История баланса и покупок'}
      </button>

      {open && data ? (
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          <section className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] p-3">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--tg-olive)]">
              {uk ? 'Транзакції' : 'Транзакции'}
            </h3>
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-auto text-[12px]">
              {(data.transactions || []).length === 0 ? (
                <li className="text-[var(--tg-muted)]">—</li>
              ) : (
                data.transactions.map((t) => (
                  <li key={t.id} className="flex justify-between gap-2">
                    <span className="truncate text-[var(--tg-ink)]">
                      {t.description || t.type}
                    </span>
                    <span className="shrink-0 font-semibold">€{Number(t.amount).toFixed(2)}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
          <section className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] p-3">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--tg-olive)]">
              {uk ? 'Пакети' : 'Пакеты'}
            </h3>
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-auto text-[12px]">
              {(data.packages || []).length === 0 ? (
                <li className="text-[var(--tg-muted)]">—</li>
              ) : (
                data.packages.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span>
                      {p.packageType} · {p.listingsCount} · {p.status}
                    </span>
                    <span className="font-semibold">€{Number(p.price).toFixed(2)}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
          <section className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] p-3">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--tg-olive)]">
              {uk ? 'Реклама' : 'Реклама'}
            </h3>
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-auto text-[12px]">
              {(data.promotions || []).length === 0 ? (
                <li className="text-[var(--tg-muted)]">—</li>
              ) : (
                data.promotions.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span>
                      {p.promotionType}
                      {p.listingId ? ` #${p.listingId}` : ''} · {p.status}
                    </span>
                    <span className="font-semibold">€{Number(p.price).toFixed(2)}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  );
}

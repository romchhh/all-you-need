'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PACKAGE_PRICES, type PackageType } from '@/lib/payments/paymentConstants';
import { WalletHistory } from '@/components/WalletHistory';

const TOP_UP_AMOUNTS = [5, 10, 20, 50, 100];

export function ProfileWallet({
  lang,
  balance,
  packagesBalance,
}: {
  lang: string;
  balance: number;
  packagesBalance: number;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [topUp, setTopUp] = useState(10);
  const [pack, setPack] = useState<PackageType>('pack_3');
  const [payMethod, setPayMethod] = useState<'balance' | 'direct'>('direct');

  async function topUpBalance() {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/payments/create-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: topUp, type: 'balance', lang }),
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
      setInfo(uk ? 'Інвойс створено' : 'Инвойс создан');
      router.refresh();
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  async function buyPackage() {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/listings/packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageType: pack, paymentMethod: payMethod, lang }),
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
      setInfo(uk ? 'Пакет куплено' : 'Пакет куплен');
      router.refresh();
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 rounded-[24px] border border-[var(--tg-border)] bg-white p-4 sm:p-6">
      <h2 className="text-[16px] font-bold text-[var(--tg-ink)]">
        {uk ? 'Гаманець і пакети' : 'Кошелёк и пакеты'}
      </h2>
      <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
        {uk
          ? `Баланс €${balance.toFixed(2)} · пакетів оголошень: ${packagesBalance}`
          : `Баланс €${balance.toFixed(2)} · пакетов объявлений: ${packagesBalance}`}
      </p>

      {error ? (
        <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{error}</p>
      ) : null}
      {info ? (
        <p className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700">{info}</p>
      ) : null}

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--tg-olive)]">
            {uk ? 'Поповнити баланс (MonoPay)' : 'Пополнить баланс (MonoPay)'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {TOP_UP_AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setTopUp(a)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                  topUp === a
                    ? 'bg-[var(--tg-header)] text-white'
                    : 'border border-[var(--tg-border)] text-[var(--tg-ink)]'
                }`}
              >
                €{a}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void topUpBalance()}
            className="mt-3 inline-flex h-10 items-center rounded-full bg-[var(--tg-lime)] px-4 text-[13px] font-semibold text-[var(--tg-ink)] disabled:opacity-50"
          >
            {uk ? `Оплатити €${topUp}` : `Оплатить €${topUp}`}
          </button>
        </div>

        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--tg-olive)]">
            {uk ? 'Купити пакет оголошень' : 'Купить пакет объявлений'}
          </p>
          <select
            value={pack}
            onChange={(e) => setPack(e.target.value as PackageType)}
            className="mt-2 w-full rounded-2xl border border-[var(--tg-border)] bg-white px-3 py-2.5 text-[13px]"
          >
            {(Object.keys(PACKAGE_PRICES) as PackageType[]).map((key) => {
              const p = PACKAGE_PRICES[key];
              return (
                <option key={key} value={key}>
                  {p.count} {uk ? 'оголошень' : 'объявлений'} — €{p.price}
                </option>
              );
            })}
          </select>
          <div className="mt-2 flex flex-wrap gap-3 text-[12px]">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="radio"
                checked={payMethod === 'direct'}
                onChange={() => setPayMethod('direct')}
              />
              MonoPay
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="radio"
                checked={payMethod === 'balance'}
                onChange={() => setPayMethod('balance')}
              />
              {uk ? 'З балансу' : 'С баланса'}
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void buyPackage()}
            className="mt-3 inline-flex h-10 items-center rounded-full bg-[var(--tg-header)] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
          >
            {uk ? 'Купити пакет' : 'Купить пакет'}
          </button>
        </div>
      </div>

      <WalletHistory lang={lang} />
    </section>
  );
}

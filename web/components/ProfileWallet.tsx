'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Package, Wallet } from 'lucide-react';
import { PACKAGE_PRICES, type PackageType } from '@/lib/payments/paymentConstants';
import { WalletHistory } from '@/components/WalletHistory';

const TOP_UP_AMOUNTS = [5, 10, 20, 30, 50, 100];

const PACKAGE_META: Record<
  PackageType,
  { badge?: { uk: string; ru: string }; save?: string }
> = {
  pack_3: {},
  pack_5: { badge: { uk: 'Популярний', ru: 'Популярный' } },
  pack_10: { save: '≈ €1.50' },
  pack_30: { badge: { uk: 'Вигідно', ru: 'Выгодно' }, save: '≈ €1.00' },
};

type Panel = 'topup' | 'packages';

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
  const [panel, setPanel] = useState<Panel>('topup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [topUp, setTopUp] = useState(10);
  const [pack, setPack] = useState<PackageType>('pack_5');
  const [payMethod, setPayMethod] = useState<'balance' | 'direct'>('direct');

  const selectedPack = PACKAGE_PRICES[pack];
  const canPayFromBalance = balance >= selectedPack.price;

  const packHint = useMemo(() => {
    if (payMethod === 'balance' && !canPayFromBalance) {
      return uk
        ? `На балансі €${balance.toFixed(2)} — не вистачає €${(selectedPack.price - balance).toFixed(2)}`
        : `На балансе €${balance.toFixed(2)} — не хватает €${(selectedPack.price - balance).toFixed(2)}`;
    }
    return null;
  }, [payMethod, canPayFromBalance, balance, selectedPack.price, uk]);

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
        setError(data.error || (uk ? 'Помилка оплати' : 'Ошибка оплаты'));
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
    if (payMethod === 'balance' && !canPayFromBalance) {
      setError(
        uk
          ? 'Недостатньо коштів на балансі. Поповніть або оберіть MonoPay.'
          : 'Недостаточно средств на балансе. Пополните или выберите MonoPay.',
      );
      setPanel('topup');
      return;
    }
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
        setError(data.error || (uk ? 'Помилка покупки' : 'Ошибка покупки'));
        return;
      }
      if (data.pageUrl) {
        window.location.href = data.pageUrl;
        return;
      }
      setInfo(uk ? 'Пакет зараховано на рахунок' : 'Пакет зачислен на счёт');
      router.refresh();
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="wallet"
      className="mt-5 overflow-hidden rounded-[28px] border border-[var(--tg-ink)]/10 bg-[var(--tg-header)] text-white shadow-[0_20px_50px_rgba(30,32,29,0.18)]"
    >
      <div className="px-5 pb-2 pt-5 sm:px-6 sm:pt-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tg-lime)]/80">
              {uk ? 'Гаманець' : 'Кошелёк'}
            </p>
            <h2 className="mt-1 text-[22px] font-bold tracking-tight sm:text-[24px]">
              {uk ? 'Баланс і пакети' : 'Баланс и пакеты'}
            </h2>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
            <Wallet size={20} className="text-[var(--tg-lime)]" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
            <p className="text-[12px] text-white/55">{uk ? 'Баланс' : 'Баланс'}</p>
            <p className="mt-1 text-[26px] font-bold leading-none tracking-tight text-[var(--tg-lime)]">
              €{balance.toFixed(2)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
            <p className="text-[12px] text-white/55">
              {uk ? 'Пакети оголошень' : 'Пакеты объявлений'}
            </p>
            <p className="mt-1 flex items-baseline gap-1.5 text-[26px] font-bold leading-none tracking-tight text-white">
              {packagesBalance}
              <Package size={16} className="text-white/40" />
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 pt-4 sm:px-6">
        <div className="flex gap-1 rounded-2xl bg-black/25 p-1">
          <button
            type="button"
            onClick={() => setPanel('topup')}
            className={`flex-1 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-colors ${
              panel === 'topup'
                ? 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
                : 'text-white/65 hover:text-white'
            }`}
          >
            {uk ? 'Поповнити' : 'Пополнить'}
          </button>
          <button
            type="button"
            onClick={() => setPanel('packages')}
            className={`flex-1 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-colors ${
              panel === 'packages'
                ? 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
                : 'text-white/65 hover:text-white'
            }`}
          >
            {uk ? 'Купити пакет' : 'Купить пакет'}
          </button>
        </div>
      </div>

      <div className="px-5 py-5 sm:px-6 sm:pb-6">
        {error ? (
          <p className="mb-4 rounded-2xl border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-200">
            {error}
          </p>
        ) : null}
        {info ? (
          <p className="mb-4 rounded-2xl border border-[var(--tg-lime)]/30 bg-[var(--tg-lime)]/10 px-3.5 py-2.5 text-[13px] text-[var(--tg-lime)]">
            {info}
          </p>
        ) : null}

        {panel === 'topup' ? (
          <div>
            <p className="text-[13px] font-semibold text-white">
              {uk ? 'Сума поповнення' : 'Сумма пополнения'}
            </p>
            <p className="mt-1 text-[12px] text-white/50">
              {uk ? 'Оплата через MonoPay · мін. €5' : 'Оплата через MonoPay · мин. €5'}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {TOP_UP_AMOUNTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setTopUp(a)}
                  className={`rounded-xl border-2 px-2 py-3 text-[15px] font-bold transition-all ${
                    topUp === a
                      ? 'scale-[1.02] border-[var(--tg-lime)] bg-[var(--tg-lime)] text-[var(--tg-ink)] shadow-md'
                      : 'border-white/15 bg-white/[0.04] text-white hover:border-white/35'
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
              className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--tg-lime)] text-[14px] font-semibold text-[var(--tg-ink)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              {uk ? `Оплатити €${topUp}` : `Оплатить €${topUp}`}
            </button>
          </div>
        ) : (
          <div>
            <p className="text-[13px] font-semibold text-white">
              {uk ? 'Оберіть пакет' : 'Выберите пакет'}
            </p>
            <p className="mt-1 text-[12px] text-white/50">
              {uk
                ? '1 пакет = 1 публікація оголошення на маркетплейсі'
                : '1 пакет = 1 публикация объявления на маркетплейсе'}
            </p>

            <div className="mt-3 space-y-2.5">
              {(Object.keys(PACKAGE_PRICES) as PackageType[]).map((key) => {
                const p = PACKAGE_PRICES[key];
                const meta = PACKAGE_META[key];
                const selected = pack === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPack(key)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition-all ${
                      selected
                        ? 'scale-[1.01] border-[var(--tg-lime)] bg-[var(--tg-lime)]/15 shadow-md'
                        : 'border-white/12 bg-white/[0.03] hover:border-white/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-bold text-white">
                          {p.count} {uk ? 'оголошень' : 'объявлений'}
                        </span>
                        {meta.badge ? (
                          <span className="rounded-full border border-[var(--tg-lime)]/35 bg-[var(--tg-lime)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--tg-lime)]">
                            {uk ? meta.badge.uk : meta.badge.ru}
                          </span>
                        ) : null}
                      </div>
                      {meta.save ? (
                        <p className="mt-1 text-[12px] text-[var(--tg-lime)]/80">
                          {uk ? 'від' : 'от'} {meta.save} / шт
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[18px] font-bold text-[var(--tg-lime)]">
                        €{p.price.toFixed(p.price % 1 ? 1 : 0)}
                      </span>
                      {selected ? (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--tg-lime)] text-[var(--tg-ink)]">
                          <Check size={14} strokeWidth={3} />
                        </span>
                      ) : (
                        <span className="h-6 w-6 rounded-full border border-white/25" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <p className="mb-2 text-[12px] font-semibold text-white/70">
                {uk ? 'Спосіб оплати' : 'Способ оплаты'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayMethod('direct')}
                  className={`rounded-2xl border-2 px-3 py-3 text-left transition-all ${
                    payMethod === 'direct'
                      ? 'border-[var(--tg-lime)] bg-[var(--tg-lime)]/15'
                      : 'border-white/12 bg-white/[0.03]'
                  }`}
                >
                  <p className="text-[13px] font-bold text-white">MonoPay</p>
                  <p className="mt-0.5 text-[11px] text-white/50">
                    {uk ? 'Карткою зараз' : 'Картой сейчас'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('balance')}
                  className={`rounded-2xl border-2 px-3 py-3 text-left transition-all ${
                    payMethod === 'balance'
                      ? 'border-[var(--tg-lime)] bg-[var(--tg-lime)]/15'
                      : 'border-white/12 bg-white/[0.03]'
                  }`}
                >
                  <p className="text-[13px] font-bold text-white">
                    {uk ? 'З балансу' : 'С баланса'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/50">€{balance.toFixed(2)}</p>
                </button>
              </div>
              {packHint ? (
                <p className="mt-2 text-[12px] text-amber-200/90">{packHint}</p>
              ) : null}
            </div>

            <button
              type="button"
              disabled={busy || (payMethod === 'balance' && !canPayFromBalance)}
              onClick={() => void buyPackage()}
              className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--tg-lime)] text-[14px] font-semibold text-[var(--tg-ink)] transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              {payMethod === 'direct'
                ? uk
                  ? `Оплатити €${selectedPack.price} · MonoPay`
                  : `Оплатить €${selectedPack.price} · MonoPay`
                : uk
                  ? `Списати €${selectedPack.price} з балансу`
                  : `Списать €${selectedPack.price} с баланса`}
            </button>
          </div>
        )}

        <WalletHistory lang={lang} />
      </div>
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, CircleAlert, Loader2 } from 'lucide-react';
import { withLang } from '@/lib/locale-path';

export function PaymentSuccessClient({
  lang,
  invoiceId,
  paymentRef,
  type,
  profileLabel,
  homeLabel,
}: {
  lang: string;
  invoiceId?: string | null;
  paymentRef?: string | null;
  type: string;
  profileLabel: string;
  homeLabel: string;
}) {
  const uk = lang === 'uk';
  const [status, setStatus] = useState<'checking' | 'success' | 'pending' | 'error'>('checking');

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;

    async function resolveInvoiceId(): Promise<string | null> {
      if (invoiceId) return invoiceId;
      try {
        const qs = paymentRef ? `?ref=${encodeURIComponent(paymentRef)}` : '';
        const res = await fetch(`/api/payments/latest${qs}`);
        const data = await res.json();
        return data.invoiceId || null;
      } catch {
        return null;
      }
    }

    async function poll() {
      attempts += 1;
      try {
        const id = await resolveInvoiceId();
        if (!id) {
          if (attempts < 6) setTimeout(() => void poll(), 1500);
          else if (!cancelled) setStatus('pending');
          return;
        }
        const res = await fetch(
          `/api/payments/check-status?invoiceId=${encodeURIComponent(id)}`,
        );
        const data = await res.json();
        if (cancelled) return;
        if (res.ok && data.status === 'success') {
          setStatus('success');
          return;
        }
        if (attempts < 8) {
          setTimeout(() => void poll(), 1500);
        } else {
          setStatus('pending');
        }
      } catch {
        if (!cancelled) {
          if (attempts < 8) setTimeout(() => void poll(), 1500);
          else setStatus('error');
        }
      }
    }

    setStatus('checking');
    void poll();
    return () => {
      cancelled = true;
    };
  }, [invoiceId, paymentRef]);

  const title =
    status === 'checking'
      ? uk
        ? 'Підтверджуємо оплату…'
        : 'Подтверждаем оплату…'
      : status === 'pending'
        ? uk
          ? 'Оплату отримано, обробка ще йде'
          : 'Оплата получена, обработка ещё идёт'
        : status === 'error'
          ? uk
            ? 'Не вдалося перевірити статус'
            : 'Не удалось проверить статус'
          : uk
            ? 'Оплату отримано'
            : 'Оплата получена';

  const hint =
    type === 'business'
      ? uk
        ? 'Бізнес-підписку активуємо протягом кількох секунд.'
        : 'Бизнес-подписку активируем в течение нескольких секунд.'
      : uk
        ? 'Баланс і пакети оновляться автоматично.'
        : 'Баланс и пакеты обновятся автоматически.';

  return (
    <section className="relative w-full max-w-[420px] rounded-[24px] border border-[var(--tg-border)] bg-white p-8 text-center shadow-[0_24px_60px_-40px_rgba(0,0,0,0.35)]">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--tg-lime)] text-[var(--tg-ink)]">
        {status === 'success' ? (
          <Check size={26} strokeWidth={2.5} aria-hidden />
        ) : status === 'error' ? (
          <CircleAlert size={26} aria-hidden />
        ) : (
          <Loader2 size={24} className="animate-spin" aria-hidden />
        )}
      </div>
      <h1 className="text-[24px] font-bold tracking-tight text-[var(--tg-ink)]">{title}</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-[var(--tg-muted)]">{hint}</p>
      <div className="mt-8 flex flex-col gap-2">
        <Link
          href={withLang('/profile', lang)}
          className="tg-btn-lime justify-center px-5 py-3.5 text-[14px]"
        >
          {profileLabel}
        </Link>
        <Link
          href={withLang('/', lang)}
          className="rounded-full border border-[var(--tg-border)] px-5 py-3 text-[13px] font-medium text-[var(--tg-ink)]"
        >
          {homeLabel}
        </Link>
      </div>
    </section>
  );
}

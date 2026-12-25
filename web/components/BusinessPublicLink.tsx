'use client';

import { useState } from 'react';

export function BusinessPublicLink({ url, lang }: { url: string; lang: string }) {
  const uk = lang === 'uk';
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ url, title: 'TradeGround' });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copy();
  }

  return (
    <section className="tg-section-card">
      <h2 className="tg-section-title">{uk ? 'Публічне посилання' : 'Публичная ссылка'}</h2>
      <p className="tg-section-subtitle">
        {uk ? 'Його можна надіслати клієнтам або зберегти.' : 'Его можно отправить клиентам или сохранить.'}
      </p>
      <p className="mt-3 break-all text-[13px] text-[var(--tg-ink)]">{url}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void copy()} className="tg-btn-lime h-10 px-4 text-[13px]">
          {copied ? (uk ? 'Скопійовано' : 'Скопировано') : uk ? 'Скопіювати' : 'Скопировать'}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="inline-flex h-10 items-center rounded-full border border-[var(--tg-border)] px-4 text-[13px] font-semibold"
        >
          {uk ? 'Поділитися' : 'Поделиться'}
        </button>
      </div>
    </section>
  );
}

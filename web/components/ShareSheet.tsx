'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Share2, X } from 'lucide-react';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  title: string;
  text: string;
  copyLabel: string;
  copiedLabel: string;
  shareLabel: string;
  telegramLabel: string;
};

export function ShareSheet({
  isOpen,
  onClose,
  url,
  title,
  text,
  copyLabel,
  copiedLabel,
  shareLabel,
  telegramLabel,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  async function onNativeShare() {
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        onClose();
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

  return createPortal(
    <div className="fixed inset-0 z-[99990] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <button type="button" className="absolute inset-0 bg-black/45" aria-label="Close" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-t-[24px] bg-white p-5 shadow-xl sm:rounded-[24px] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[var(--tg-ink)]">{shareLabel}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-ink)]"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 truncate text-[13px] text-[var(--tg-muted)]">{url}</p>
        <div className="mt-4 grid gap-2">
          {canNativeShare ? (
            <button
              type="button"
              onClick={onNativeShare}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--tg-header)] px-4 py-3 text-[14px] font-semibold text-white"
            >
              <Share2 size={16} />
              {shareLabel}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--tg-border)] bg-white px-4 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? copiedLabel : copyLabel}
          </button>
          <a
            href={telegramHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--tg-lime)] px-4 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
          >
            {telegramLabel}
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}

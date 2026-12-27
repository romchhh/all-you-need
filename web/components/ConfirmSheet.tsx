'use client';

type Props = {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmSheet({
  open,
  title,
  text,
  confirmLabel,
  cancelLabel,
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-4 sm:items-center">
      <button type="button" className="absolute inset-0" aria-label={cancelLabel} onClick={onClose} />
      <div className="relative w-full max-w-md rounded-[28px] bg-white p-5 shadow-[0_24px_60px_rgba(30,32,29,0.22)]">
        <h3 className="text-[20px] font-bold tracking-tight text-[var(--tg-ink)]">{title}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--tg-muted)]">{text}</p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-[var(--tg-border)] text-[13px] font-semibold text-[var(--tg-ink)]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex h-11 flex-1 items-center justify-center rounded-full text-[13px] font-semibold disabled:opacity-60 ${
              danger ? 'bg-red-600 text-white' : 'tg-btn-lime'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

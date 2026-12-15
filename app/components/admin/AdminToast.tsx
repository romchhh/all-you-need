'use client';

import { useEffect } from 'react';

export type AdminToastState = {
  message: string;
  type: 'success' | 'error' | 'info';
} | null;

export function AdminToast({
  toast,
  onClose,
}: {
  toast: AdminToastState;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'border-[#C8E06A]/50 bg-[#1E201D] text-[#EFF4E7]'
      : toast.type === 'error'
        ? 'border-red-400/40 bg-[#1E201D] text-red-100'
        : 'border-white/20 bg-[#1E201D] text-[#EFF4E7]';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4">
      <div
        className={`pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl ${styles}`}
        role="status"
      >
        <p className="flex-1 text-[13px] font-medium leading-snug">{toast.message}</p>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 text-[12px] font-semibold text-white/50 hover:text-white"
        >
          Закрити
        </button>
      </div>
    </div>
  );
}

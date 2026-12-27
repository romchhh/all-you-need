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
      ? 'border-[#CDE3C4] bg-[#EDF3EC] text-[#346538]'
      : toast.type === 'error'
        ? 'border-[#F5D0D0] bg-[#FDEBEC] text-[#9F2F2D]'
        : 'border-[#EAEAEA] bg-white text-[#1A1A1A]';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4">
      <div
        className={`pointer-events-auto flex max-w-md items-start gap-3 rounded-lg border px-4 py-3 shadow-sm ${styles}`}
        role="status"
      >
        <p className="flex-1 text-[13px] font-medium leading-snug">{toast.message}</p>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 text-[12px] font-semibold opacity-60 hover:opacity-100"
        >
          Закрити
        </button>
      </div>
    </div>
  );
}

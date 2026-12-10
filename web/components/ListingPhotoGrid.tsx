'use client';

import { GripVertical, Plus, X } from 'lucide-react';
import { LISTING_MAX_PHOTOS } from '@/lib/image-client';

export type PhotoItem = {
  id: string;
  preview: string;
  existingUrl?: string;
  file?: File;
};

export function ListingPhotoGrid({
  items,
  onAdd,
  onRemove,
  onMove,
  coverLabel,
  addLabel,
}: {
  items: PhotoItem[];
  onAdd: (files: FileList | null) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  coverLabel: string;
  addLabel: string;
}) {
  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
        {items.map((item, index) => (
          <div
            key={item.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', String(index));
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = Number(e.dataTransfer.getData('text/plain'));
              if (Number.isFinite(from)) onMove(from, index);
            }}
            className="group relative aspect-square overflow-hidden rounded-2xl bg-[#f0f0f0]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.preview} alt="" className="h-full w-full object-cover" />
            {index === 0 ? (
              <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                {coverLabel}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => onRemove(index)}
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white"
              aria-label="Remove"
            >
              <X size={14} />
            </button>
            <span className="absolute bottom-2 left-2 hidden rounded-full bg-white/90 p-1 text-[var(--tg-muted)] sm:inline-flex">
              <GripVertical size={14} />
            </span>
          </div>
        ))}

        {items.length < LISTING_MAX_PHOTOS ? (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[var(--tg-border)] bg-white text-[12px] text-[var(--tg-muted)] hover:border-[var(--tg-lime)] hover:bg-[var(--tg-lime-soft)]/30">
            <Plus size={20} />
            <span>{addLabel}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                onAdd(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        ) : null}
      </div>
      <p className="mt-2 text-[11px] text-[var(--tg-muted)]">
        {items.length}/{LISTING_MAX_PHOTOS}
      </p>
    </div>
  );
}

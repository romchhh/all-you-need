'use client';

import { useState } from 'react';
import { GripVertical, ImagePlus, X } from 'lucide-react';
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
  emptyHint,
  reorderHint,
}: {
  items: PhotoItem[];
  onAdd: (files: FileList | null) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  coverLabel: string;
  addLabel: string;
  emptyHint?: string;
  reorderHint?: string;
}) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [fileDragOver, setFileDragOver] = useState(false);

  function handleFiles(files: FileList | File[] | null) {
    if (!files || (files as FileList).length === 0) return;
    if (files instanceof FileList) {
      onAdd(files);
      return;
    }
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    onAdd(dt.files);
  }

  return (
    <div>
      <div
        className={`rounded-[22px] border border-dashed p-2 transition-colors sm:p-3 ${
          fileDragOver
            ? 'border-[var(--tg-olive)] bg-[var(--tg-lime-soft)]/60'
            : 'border-transparent'
        }`}
        onDragEnter={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            setFileDragOver(true);
          }
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            setFileDragOver(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setFileDragOver(false);
          }
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files?.length) {
            e.preventDefault();
            setFileDragOver(false);
            handleFiles(e.dataTransfer.files);
          }
        }}
      >
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {items.map((item, index) => {
            const isDragging = dragFrom === index;
            const isTarget = dragOver === index && dragFrom !== null && dragFrom !== index;
            return (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', String(index));
                  e.dataTransfer.effectAllowed = 'move';
                  setDragFrom(index);
                }}
                onDragEnd={() => {
                  setDragFrom(null);
                  setDragOver(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver !== index) setDragOver(index);
                }}
                onDragLeave={() => {
                  if (dragOver === index) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const from = Number(e.dataTransfer.getData('text/plain'));
                  if (Number.isFinite(from)) onMove(from, index);
                  setDragFrom(null);
                  setDragOver(null);
                }}
                className={`group relative aspect-square cursor-grab overflow-hidden rounded-[18px] bg-[var(--tg-surface)] ring-1 ring-[var(--tg-border)] transition-all active:cursor-grabbing ${
                  isDragging ? 'scale-[0.96] opacity-45 ring-[var(--tg-olive)]/40' : ''
                } ${isTarget ? 'ring-2 ring-[var(--tg-olive)] ring-offset-2' : ''} ${
                  index === 0 ? 'shadow-[0_8px_20px_rgba(30,32,29,0.08)]' : ''
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.preview}
                  alt=""
                  className="pointer-events-none h-full w-full object-cover"
                  draggable={false}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10 opacity-80 transition-opacity group-hover:opacity-100" />

                {index === 0 ? (
                  <span className="absolute left-2 top-2 rounded-full bg-[var(--tg-lime)] px-2.5 py-1 text-[10px] font-bold tracking-wide text-[var(--tg-ink)] shadow-sm">
                    {coverLabel}
                  </span>
                ) : (
                  <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white/90 backdrop-blur-sm">
                    {index + 1}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[var(--tg-ink)] shadow-sm opacity-100 transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
                  aria-label="Remove"
                >
                  <X size={14} strokeWidth={2.25} />
                </button>

                <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-1 text-[10px] font-medium text-[var(--tg-muted)] shadow-sm backdrop-blur-sm">
                  <GripVertical size={12} />
                  <span className="hidden sm:inline">drag</span>
                </span>
              </div>
            );
          })}

          {items.length < LISTING_MAX_PHOTOS ? (
            <label
              className={`group flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed px-2 text-center transition-all ${
                fileDragOver
                  ? 'border-[var(--tg-olive)] bg-[var(--tg-lime-soft)] text-[var(--tg-ink)]'
                  : 'border-[var(--tg-border)] bg-[var(--tg-surface)]/70 text-[var(--tg-muted)] hover:border-[var(--tg-olive)]/45 hover:bg-[var(--tg-lime-soft)]/50 hover:text-[var(--tg-ink)]'
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-[var(--tg-border)] transition group-hover:ring-[var(--tg-olive)]/30">
                <ImagePlus size={18} className="text-[var(--tg-olive)]" />
              </span>
              <span className="text-[12px] font-semibold leading-tight">{addLabel}</span>
              <span className="text-[10px] leading-tight text-[var(--tg-muted)]">
                JPG · PNG · WEBP
              </span>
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
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 px-0.5">
        <p className="text-[12px] leading-snug text-[var(--tg-muted)]">
          {items.length === 0
            ? emptyHint || 'Drop photos here or tap Add'
            : reorderHint || 'Drag to reorder'}
        </p>
        <p className="shrink-0 text-[12px] font-semibold tabular-nums text-[var(--tg-olive)]">
          {items.length}
          <span className="font-medium text-[var(--tg-muted)]">/{LISTING_MAX_PHOTOS}</span>
        </p>
      </div>
    </div>
  );
}

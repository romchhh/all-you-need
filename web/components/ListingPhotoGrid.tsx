'use client';

import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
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
  addMoreLabel,
  emptyHint,
  reorderHint,
  adding,
}: {
  items: PhotoItem[];
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  coverLabel: string;
  addLabel: string;
  addMoreLabel?: string;
  emptyHint?: string;
  reorderHint?: string;
  adding?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [fileDragOver, setFileDragOver] = useState(false);

  function takeFiles(list: FileList | File[] | null) {
    const files = Array.from(list || []);
    if (!files.length) return;
    onAdd(files);
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length) onAdd(files);
  }

  const picker = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      multiple
      className="hidden"
      onChange={onInputChange}
    />
  );

  return (
    <div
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
          takeFiles(e.dataTransfer.files);
        }
      }}
    >
      {picker}

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 transition-colors ${
            fileDragOver
              ? 'border-[var(--tg-olive)] bg-[var(--tg-lime-soft)]'
              : 'border-[var(--tg-border)] hover:border-[var(--tg-olive)]/50'
          }`}
        >
          <Upload size={32} className="mb-2 text-[var(--tg-olive)]" />
          <span className="text-sm font-medium text-[var(--tg-ink)]">{addLabel}</span>
          <span className="mt-1 text-[12px] text-[var(--tg-muted)]">
            {emptyHint || 'JPG · PNG · WEBP'}
          </span>
        </button>
      ) : (
        <div className="w-full">
          <div className="mb-2 grid grid-cols-3 gap-2 lg:grid-cols-4">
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
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const from = Number(e.dataTransfer.getData('text/plain'));
                    if (Number.isFinite(from)) onMove(from, index);
                    setDragFrom(null);
                    setDragOver(null);
                  }}
                  className={`relative aspect-square cursor-move overflow-hidden rounded-xl border bg-[var(--tg-surface)] ${
                    isDragging ? 'opacity-50' : ''
                  } ${
                    isTarget
                      ? 'border-[var(--tg-olive)] ring-2 ring-[var(--tg-lime)]'
                      : 'border-[var(--tg-border)]'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.preview}
                    alt=""
                    className="pointer-events-none h-full w-full object-cover"
                    draggable={false}
                  />
                  {index === 0 ? (
                    <span className="absolute left-2 top-2 rounded-full bg-[var(--tg-lime)] px-2 py-0.5 text-[10px] font-bold text-[var(--tg-ink)]">
                      {coverLabel}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(index);
                    }}
                    className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                    aria-label="Remove"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>
          {items.length < LISTING_MAX_PHOTOS ? (
            <button
              type="button"
              disabled={adding}
              onClick={() => inputRef.current?.click()}
              className={`flex w-full items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 transition-colors ${
                fileDragOver
                  ? 'border-[var(--tg-olive)] bg-[var(--tg-lime-soft)]'
                  : 'border-[var(--tg-border)] hover:border-[var(--tg-olive)]/50'
              }`}
            >
              <Upload size={20} className="mr-2 text-[var(--tg-olive)]" />
              <span className="text-sm font-medium text-[var(--tg-ink)]">
                {adding ? '…' : addMoreLabel || addLabel}
              </span>
            </button>
          ) : null}
        </div>
      )}

      <div className="mt-2 flex items-center justify-between gap-3 px-0.5">
        <p className="text-[12px] leading-snug text-[var(--tg-muted)]">
          {items.length === 0 ? '' : reorderHint}
        </p>
        <p className="shrink-0 text-[12px] font-semibold tabular-nums text-[var(--tg-olive)]">
          {items.length}/{LISTING_MAX_PHOTOS}
        </p>
      </div>
    </div>
  );
}

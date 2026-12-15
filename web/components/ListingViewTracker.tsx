'use client';

import { useEffect } from 'react';

export function ListingViewTracker({ listingId }: { listingId: number }) {
  useEffect(() => {
    if (!listingId) return;
    const key = `tg_view_${listingId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
    void fetch(`/api/listings/${listingId}/views`, { method: 'POST' }).catch(() => {});
  }, [listingId]);

  return null;
}

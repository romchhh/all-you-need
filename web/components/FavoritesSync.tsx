'use client';

import { useSession } from 'next-auth/react';
import { useEffect, useRef } from 'react';
import { clearGuestFavorites, readGuestFavorites } from '@/lib/guest-favorites';

export function FavoritesSync() {
  const { status } = useSession();
  const ran = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated' || ran.current) return;
    const ids = readGuestFavorites();
    if (!ids.length) return;
    ran.current = true;
    void fetch('/api/favorites/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingIds: ids }),
    })
      .then((res) => {
        if (res.ok) clearGuestFavorites();
      })
      .catch(() => {
        ran.current = false;
      });
  }, [status]);

  return null;
}

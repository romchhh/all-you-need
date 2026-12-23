'use client';

import { useEffect } from 'react';
import { rememberSearchQuery } from '@/components/SearchDiscover';

export function SearchHistoryTracker({ query }: { query: string }) {
  useEffect(() => {
    rememberSearchQuery(query);
  }, [query]);
  return null;
}

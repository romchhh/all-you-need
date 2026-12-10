'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Lang } from '@/lib/i18n';

const LocaleContext = createContext<Lang>('ru');

export function LocaleProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LocaleContext.Provider value={lang}>{children}</LocaleContext.Provider>;
}

/** Current UI language — prefer this over langFromPathname (middleware rewrites strip /uk). */
export function useLang(): Lang {
  return useContext(LocaleContext);
}

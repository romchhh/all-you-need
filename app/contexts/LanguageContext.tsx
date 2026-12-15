'use client';

import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { loadProfileBundle } from '@/utils/loadProfileBundle';
import ukTranslations from '@/locales/uk.json';
import ruTranslations from '@/locales/ru.json';

type Language = 'uk' | 'ru';

const BUNDLED_TRANSLATIONS: Record<Language, Record<string, unknown>> = {
  uk: ukTranslations,
  ru: ruTranslations,
};

const LANG_COOKIE_NAME = 'lang';
const LANG_COOKIE_MAX_AGE = 31536000; // 1 year

function getTelegramIdSync(): string | null {
  if (typeof window === 'undefined') return null;
  const urlParams = new URLSearchParams(window.location.search);
  const fromUrl = urlParams.get('telegramId');
  if (fromUrl) return fromUrl;
  const fromWindow = (window as any).__userTelegramId;
  if (fromWindow) return String(fromWindow);
  const tg = (window as any).Telegram?.WebApp;
  const fromTg = tg?.initDataUnsafe?.user?.id ?? (tg?.initData ? parseTelegramIdFromInitData(tg.initData) : null);
  if (fromTg != null) return String(fromTg);
  return null;
}

function parseTelegramIdFromInitData(initData: string): number | null {
  try {
    const params = new URLSearchParams(initData);
    const userParam = params.get('user');
    if (userParam) {
      const user = JSON.parse(decodeURIComponent(userParam));
      return user?.id ?? null;
    }
  } catch {
    // ignore
  }
  return null;
}

function setLangCookie(lang: Language) {
  if (typeof document === 'undefined') return;
  document.cookie = `${LANG_COOKIE_NAME}=${lang}; path=/; max-age=${LANG_COOKIE_MAX_AGE}; SameSite=Lax`;
}

function getLangFromPath(path: string | null | undefined): Language | null {
  if (!path) return null;
  if (path.startsWith('/ru')) return 'ru';
  if (path.startsWith('/uk')) return 'uk';
  return null;
}

function readSavedLanguage(): Language | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem('language');
    if (saved === 'uk' || saved === 'ru') return saved;
  } catch {
    /* ignore */
  }
  return null;
}

function pathWithLang(path: string, lang: Language): string {
  const bare = path.replace(/^\/(uk|ru)/, '') || '/';
  return `/${lang}${bare.startsWith('/') ? bare : `/${bare}`}`;
}

async function persistLanguageToDb(telegramId: string, lang: Language) {
  try {
    await fetch('/api/user/language', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telegramId, language: lang }),
    });
  } catch (error) {
    console.error('Failed to save language to database:', error);
  }
}

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};

interface LanguageProviderProps {
  children: ReactNode;
  initialLanguage?: Language;
  userTelegramId?: string;
}

export const LanguageProvider = ({ children, initialLanguage, userTelegramId }: LanguageProviderProps) => {
  const router = useRouter();
  const pathname = usePathname();
  /** Only persist to DB after an explicit user switch (or confirmed DB load). */
  const allowDbPersistRef = useRef(false);

  const getInitialLanguage = (): Language => {
    if (typeof window !== 'undefined') {
      const saved = readSavedLanguage();
      if (saved) return saved;
      const pathLang = getLangFromPath(window.location.pathname);
      if (pathLang) return pathLang;
    }
    return initialLanguage || 'uk';
  };

  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  const [translations, setTranslations] = useState<Record<string, any>>(() =>
    BUNDLED_TRANSLATIONS[getInitialLanguage()] ?? BUNDLED_TRANSLATIONS.uk
  );
  const [isLoadingLanguage, setIsLoadingLanguage] = useState(false);

  // Prefer saved/DB language over accidental URL prefix from deep-links.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const path = pathname ?? window.location.pathname;
    const urlLang = getLangFromPath(path);
    const saved = readSavedLanguage();
    const hasTelegramUser = Boolean(userTelegramId || getTelegramIdSync());

    if (urlLang && saved && urlLang !== saved) {
      // Deep-link / BotFather URL opened with wrong prefix — keep user preference.
      setLanguageState(saved);
      setLangCookie(saved);
      const search = window.location.search || '';
      router.replace(pathWithLang(path, saved) + search);
      return;
    }

    if (urlLang) {
      setLanguageState((prev) => (prev === urlLang ? prev : urlLang));
      setLangCookie(urlLang);
      // Don't stamp URL lang into localStorage for Telegram users before DB sync —
      // otherwise a wrong BotFather/deep-link prefix permanently wins over DB.
      if (!hasTelegramUser || saved === urlLang) {
        try {
          localStorage.setItem('language', urlLang);
        } catch {
          /* ignore */
        }
      }
    }
  }, [pathname, router, userTelegramId]);

  useEffect(() => {
    const loadLanguageFromDB = async () => {
      if (typeof window === 'undefined') return;
      const path = pathname ?? window.location.pathname;
      const urlLang = getLangFromPath(path);
      const telegramId = userTelegramId || (window as any).__userTelegramId || getTelegramIdSync();
      const urlParams = new URLSearchParams(window.location.search);
      const telegramIdFromUrl = urlParams.get('telegramId');
      const finalTelegramId = telegramId?.toString() ?? telegramIdFromUrl ?? null;
      const saved = readSavedLanguage();

      if (!finalTelegramId) return;

      setIsLoadingLanguage(true);
      try {
        const tid = parseInt(finalTelegramId, 10);
        if (Number.isNaN(tid)) return;
        const { res, data } = await loadProfileBundle(tid);
        if (!res.ok || (data.language !== 'uk' && data.language !== 'ru')) return;

        const dbLang = data.language as Language;
        // DB is source of truth for returning users; never overwrite DB from URL.
        if (urlLang && urlLang !== dbLang) {
          setLanguageState(dbLang);
          localStorage.setItem('language', dbLang);
          setLangCookie(dbLang);
          const search = window.location.search || '';
          router.replace(pathWithLang(path, dbLang) + search);
          return;
        }

        if (!urlLang && saved !== dbLang) {
          setLanguageState(dbLang);
          localStorage.setItem('language', dbLang);
          setLangCookie(dbLang);
          const search = window.location.search || '';
          router.replace(pathWithLang(path, dbLang) + search);
        } else if (!urlLang && !saved) {
          setLanguageState(dbLang);
          localStorage.setItem('language', dbLang);
          setLangCookie(dbLang);
        }
      } catch (error) {
        console.error('Failed to load language from database:', error);
      } finally {
        setIsLoadingLanguage(false);
      }
    };

    const telegramId = getTelegramIdSync() || userTelegramId;
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const hasTelegramId = !!telegramId || !!urlParams?.get('telegramId');
    const delay = hasTelegramId ? 0 : 300;
    const timer = setTimeout(loadLanguageFromDB, delay);

    let ticks = 0;
    const checkInterval = setInterval(() => {
      ticks += 1;
      if ((window as any).__userTelegramId && !userTelegramId) {
        loadLanguageFromDB();
        clearInterval(checkInterval);
      } else if (ticks >= 8) {
        clearInterval(checkInterval);
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      clearInterval(checkInterval);
    };
    // Intentionally only on telegram id mount — not on every pathname change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userTelegramId]);

  useEffect(() => {
    setTranslations(BUNDLED_TRANSLATIONS[language] ?? BUNDLED_TRANSLATIONS.uk);
  }, [language]);

  useEffect(() => {
    if (typeof window === 'undefined' || isLoadingLanguage) return;
    localStorage.setItem('language', language);
    setLangCookie(language);
    // Persist to DB only after explicit setLanguage (LanguageSwitcher), not from URL/deep-link.
    if (!allowDbPersistRef.current) return;
    allowDbPersistRef.current = false;
    const telegramIdForSync = userTelegramId || getTelegramIdSync();
    if (telegramIdForSync) {
      void persistLanguageToDb(String(telegramIdForSync), language);
    }
  }, [language, isLoadingLanguage, userTelegramId]);

  const setLanguage = useCallback((lang: Language) => {
    allowDbPersistRef.current = true;
    setLanguageState(lang);
    try {
      localStorage.setItem('language', lang);
    } catch {
      /* ignore */
    }
    setLangCookie(lang);
  }, []);

  const t = useCallback((key: string, params?: Record<string, string>): string => {
    const keys = key.split('.');
    let value: any = translations;
    
    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        return key;
      }
    }
    
    if (typeof value === 'string') {
      if (params) {
        return value.replace(/\{(\w+)\}/g, (match, paramKey) => {
          return params[paramKey] || match;
        });
      }
      return value;
    }
    
    return key;
  }, [language, translations]);

  const contextValue = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
};

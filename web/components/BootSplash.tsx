'use client';

import { useEffect, useState } from 'react';

const MIN_VISIBLE_MS = 420;

/** Cold-start splash — React-owned, never remove() from the DOM manually. */
export function BootSplash({ lang = 'ru' }: { lang?: string }) {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  const uk = lang === 'uk';

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, MIN_VISIBLE_MS);
    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, MIN_VISIBLE_MS + 220);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      id="app-boot-splash"
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={fading ? 'is-done' : undefined}
      suppressHydrationWarning
    >
      <div className="app-boot-splash-inner">
        <div className="app-boot-splash-logo-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            id="app-boot-splash-logo"
            src="/images/Group-1000007086-light.svg"
            alt=""
            width={408}
            height={129}
            draggable={false}
          />
        </div>
        <p className="app-boot-splash-text">{uk ? 'Завантаження...' : 'Загрузка...'}</p>
      </div>
    </div>
  );
}

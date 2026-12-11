'use client';

import { useEffect } from 'react';

let lockCount = 0;
let savedScrollY = 0;

function lockBody() {
  savedScrollY = window.scrollY;
  const scrollbar = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.overflow = 'hidden';
  document.body.style.position = 'fixed';
  document.body.style.top = `-${savedScrollY}px`;
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
  if (scrollbar > 0) {
    document.body.style.paddingRight = `${scrollbar}px`;
  }
  document.documentElement.style.overflow = 'hidden';
}

function unlockBody() {
  document.body.style.overflow = '';
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.left = '';
  document.body.style.right = '';
  document.body.style.width = '';
  document.body.style.paddingRight = '';
  document.documentElement.style.overflow = '';
  window.scrollTo(0, savedScrollY);
}

/** Ref-counted body scroll lock — safe for stacked modals. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockCount += 1;
    if (lockCount === 1) lockBody();
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) unlockBody();
    };
  }, [locked]);
}

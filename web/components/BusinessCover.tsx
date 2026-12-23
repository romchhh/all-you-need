'use client';

import { useEffect, useState } from 'react';

export function BusinessCover({
  src,
  className,
  fallbackClassName,
}: {
  src: string | null | undefined;
  className: string;
  fallbackClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={
          fallbackClassName ||
          `${className} bg-gradient-to-br from-[var(--tg-olive)] to-[var(--tg-lime)]`
        }
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

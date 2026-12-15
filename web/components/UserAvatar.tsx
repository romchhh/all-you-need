'use client';

import { useEffect, useState } from 'react';

export function UserAvatar({
  src,
  name,
  className = '',
  textClassName = 'text-[22px]',
}: {
  src: string | null | undefined;
  name: string;
  className?: string;
  textClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const letter = (name || 'T').trim().slice(0, 1).toUpperCase() || 'T';
  const showImg = !!src && !failed;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={`flex h-full w-full items-center justify-center font-bold ${textClassName}`}>
          {letter}
        </span>
      )}
    </div>
  );
}

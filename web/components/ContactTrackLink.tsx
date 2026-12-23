'use client';

export function ContactTrackLink({
  href,
  entityType,
  entityId,
  className,
  children,
  external,
}: {
  href: string;
  entityType: 'listing' | 'business_profile';
  entityId: number;
  className?: string;
  children: React.ReactNode;
  external?: boolean;
}) {
  function track() {
    void fetch('/api/analytics/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entityType, entityId }),
    }).catch(() => {});
  }

  return (
    <a
      href={href}
      className={className}
      onClick={track}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
    >
      {children}
    </a>
  );
}

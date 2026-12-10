import type { ReactNode } from 'react';

/** Clickable @username and URLs in listing descriptions (Mini App parity). */
export function descriptionWithLinks(text: string): ReactNode[] {
  if (!text || typeof text !== 'string') return [text || ''];

  const result: ReactNode[] = [];
  const combinedRegex =
    /@([a-zA-Z][a-zA-Z0-9_]{4,31})(?=\s|$|[^\w])|(https?:\/\/[^\s]+|t\.me\/[a-zA-Z0-9_]+)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = combinedRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      const username = match[1];
      result.push(
        <a
          key={`tg-${match.index}-${username}`}
          href={`https://t.me/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-[var(--tg-olive)] underline"
        >
          @{username}
        </a>,
      );
    } else if (match[2]) {
      let url = match[2].replace(/[.,;:!?)]+$/, '');
      const displayUrl = url.length > 50 ? `${url.slice(0, 47)}…` : url;
      const safeHref =
        url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`;
      result.push(
        <a
          key={`url-${match.index}`}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-[var(--tg-olive)] underline"
        >
          {displayUrl}
        </a>,
      );
    }

    lastIndex = combinedRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    result.push(text.slice(lastIndex));
  }

  return result.length > 0 ? result : [text];
}

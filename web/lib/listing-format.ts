import type { Lang } from '@/lib/i18n';

export function formatPriceLabel(
  listing: { price: string; currency?: string | null; isFree?: boolean },
  lang: Lang,
): string {
  if (listing.isFree) return lang === 'uk' ? 'Безкоштовно' : 'Бесплатно';
  const raw = (listing.price || '').trim();
  if (!raw || /договор|договір|negotiable|по договор/i.test(raw)) {
    return lang === 'uk' ? 'Договірна' : 'Договорная';
  }
  if (/€|eur|\$|usd|грн|uah/i.test(raw)) return raw;
  const currency = (listing.currency || 'EUR').toUpperCase();
  const symbol = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency;
  return `${raw} ${symbol}`.trim();
}

export function formatRelativeTime(date: Date | string | null | undefined, lang: Lang): string {
  if (!date) return '';
  const ts = typeof date === 'string' ? new Date(date).getTime() : date.getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const uk = lang === 'uk';

  if (diffSec < 60) return uk ? 'щойно' : 'только что';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return uk ? `${mins} хв тому` : `${mins} мин назад`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return uk ? `${hours} год тому` : `${hours} ч назад`;
  const days = Math.floor(hours / 24);
  if (days < 7) return uk ? `${days} дн. тому` : `${days} дн. назад`;
  return new Date(ts).toLocaleDateString(uk ? 'uk-UA' : 'ru-RU');
}

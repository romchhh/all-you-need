import { absoluteUrl } from '@/lib/seo';
import { listingHref } from '@/lib/urls';

export function buildSellerContactMessage(opts: {
  listingId: number;
  title: string;
  lang: 'ru' | 'uk';
}): string {
  const uk = opts.lang === 'uk';
  const titleRaw = opts.title.trim() || (uk ? 'Оголошення' : 'Объявление');
  const title = titleRaw.length > 120 ? `${titleRaw.slice(0, 117)}…` : titleRaw;
  const listingUrl = absoluteUrl(listingHref(opts.listingId, titleRaw));
  const lines = uk
    ? ['👋 Вітаю!', 'Мене зацікавило ваше оголошення:', '', title, '', 'Пропозиція ще актуальна?']
    : ['👋 Здравствуйте!', 'Меня заинтересовало ваше объявление:', '', title, '', 'Предложение ещё актуально?'];
  lines.push('', uk ? '🔗 Відкрити оголошення:' : '🔗 Открыть объявление:', listingUrl);
  return lines.join('\n');
}

export function telegramContactHref(opts: {
  username?: string | null;
  telegram?: string | null;
  listingId?: number;
  title?: string;
  lang?: 'ru' | 'uk';
}): string | null {
  const raw = (opts.telegram || opts.username || '').trim();
  if (!raw) return null;
  const handle = raw.replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '');
  if (!handle) return null;
  if (opts.listingId && opts.title) {
    const text = buildSellerContactMessage({
      listingId: opts.listingId,
      title: opts.title,
      lang: opts.lang === 'uk' ? 'uk' : 'ru',
    });
    return `https://t.me/${handle}?text=${encodeURIComponent(text)}`;
  }
  return `https://t.me/${handle}`;
}

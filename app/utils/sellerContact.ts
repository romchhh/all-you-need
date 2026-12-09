import {
  getListingMiniAppLink,
  getListingPhotoShortLink,
} from '@/utils/botLinks';
import type { TelegramWebApp } from '@/types/telegram';

export type SellerContactLang = 'ru' | 'uk';

/** Telegram часто обрізає/ігнорує ?text=, якщо весь URL довший ~2KB. */
const MAX_TME_LINK_LENGTH = 1500;

export function resolveSellerContactLang(lang: string | undefined): SellerContactLang {
  return lang === 'uk' ? 'uk' : 'ru';
}

export type BuildSellerContactMessageOptions = {
  /**
   * Абсолютний URL фото (fallback).
   * Якщо передано listingId — у текст іде коротке /p/{id}.
   */
  imageUrl?: string | null;
  /** Для короткого посилання на фото /p/{id}. */
  listingId?: number | null;
};

/**
 * Канонічний шаблон «Написати продавцю» (зафіксовано 2026-12):
 *
 * 👋 Здравствуйте!
 * Меня заинтересовало ваше объявление:
 *
 * {title}
 *
 * Предложение ещё актуально?
 *
 * 📷 Фото:
 * https://tradegrnd.com/p/{id}
 * 🔗 Открыть объявление:
 * https://t.me/TradeGroundBot?startapp=listing_{id}
 */
export function buildSellerContactMessage(
  listingTitle: string,
  listingUrl: string,
  lang: SellerContactLang = 'ru',
  options?: BuildSellerContactMessageOptions,
): string {
  const titleRaw = listingTitle.trim() || (lang === 'uk' ? 'Оголошення' : 'Объявление');
  const title = titleRaw.length > 120 ? `${titleRaw.slice(0, 117)}…` : titleRaw;
  const link = listingUrl.trim();
  const listingId =
    options?.listingId != null && Number.isFinite(Number(options.listingId))
      ? Number(options.listingId)
      : null;
  const imageUrl =
    listingId != null && listingId > 0
      ? getListingPhotoShortLink(listingId)
      : String(options?.imageUrl || '').trim();

  const lines: string[] =
    lang === 'uk'
      ? ['👋 Вітаю!', 'Мене зацікавило ваше оголошення:', '', title]
      : ['👋 Здравствуйте!', 'Меня заинтересовало ваше объявление:', '', title];

  lines.push(
    '',
    lang === 'uk' ? 'Пропозиція ще актуальна?' : 'Предложение ещё актуально?'
  );

  if (imageUrl) {
    lines.push('', '📷 Фото:', imageUrl);
  }

  if (link) {
    lines.push(
      '',
      lang === 'uk' ? '🔗 Відкрити оголошення:' : '🔗 Открыть объявление:',
      link
    );
  }

  return lines.join('\n');
}

export function buildSellerProfileContactMessage(
  profileUrl: string,
  lang: SellerContactLang = 'ru',
): string {
  const link = profileUrl.trim();
  if (lang === 'uk') {
    return ['Вітаю!', 'Цікавлять ваші оголошення на Trade Ground.', link]
      .filter(Boolean)
      .join('\n');
  }
  return ['Здравствуйте!', 'Интересуют ваши объявления на Trade Ground.', link]
    .filter(Boolean)
    .join('\n');
}

export function buildSellerTelegramLink(username: string, message: string): string {
  const clean = username.replace(/^@/, '').trim();
  let text = message.trim();
  let link = `https://t.me/${clean}?text=${encodeURIComponent(text)}`;
  while (link.length > MAX_TME_LINK_LENGTH && text.length > 48) {
    text = `${text.slice(0, Math.max(40, Math.floor(text.length * 0.75))).trim()}…`;
    link = `https://t.me/${clean}?text=${encodeURIComponent(text)}`;
  }
  return link;
}

export function getListingContactUrl(listingId: number): string {
  return getListingMiniAppLink(listingId);
}

function extractTextParam(link: string): string | null {
  try {
    const url = new URL(link);
    const text = url.searchParams.get('text');
    return text && text.trim() ? text : null;
  } catch {
    const match = link.match(/[?&]text=([^&]*)/);
    if (!match) return null;
    try {
      const text = decodeURIComponent(match[1].replace(/\+/g, ' '));
      return text.trim() ? text : null;
    } catch {
      return null;
    }
  }
}

function toTgResolveLink(httpsTmeLink: string): string | null {
  try {
    const url = new URL(httpsTmeLink);
    if (!/^(t\.me|telegram\.me)$/i.test(url.hostname)) return null;
    const parts = url.pathname.replace(/^\//, '').split('/').filter(Boolean);
    if (parts.length !== 1) return null;
    const domain = parts[0];
    if (!domain || domain === 'share') return null;
    const text = url.searchParams.get('text');
    return text
      ? `tg://resolve?domain=${encodeURIComponent(domain)}&text=${encodeURIComponent(text)}`
      : `tg://resolve?domain=${encodeURIComponent(domain)}`;
  } catch {
    return null;
  }
}

async function copyTextQuiet(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !text.trim()) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export type OpenTelegramPrefillResult = {
  copied: boolean;
};

/**
 * Відкрити t.me / share з заготовленим текстом.
 * Копіює текст у буфер (якщо ?text= клієнт зріже — можна вставити).
 * Пробує openTelegramLink, location.href і tg://resolve.
 */
export function openTelegramUrlWithPrefill(
  link: string,
  tg?: TelegramWebApp,
): OpenTelegramPrefillResult {
  tg?.HapticFeedback?.impactOccurred('medium');
  if (typeof window === 'undefined') return { copied: false };

  const prefillText = extractTextParam(link);
  let copied = false;
  if (prefillText) {
    void copyTextQuiet(prefillText).then((ok) => {
      copied = copied || ok;
    });
    // sync best-effort for older webviews
    try {
      const ta = document.createElement('textarea');
      ta.value = prefillText;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy') || copied;
      ta.remove();
    } catch {
      // ignore
    }
  }

  const isTme = /^https:\/\/(t\.me|telegram\.me)\//i.test(link);

  // 1) Офіційний Mini App API — на багатьох клієнтах зберігає ?text=
  if (isTme && tg?.openTelegramLink) {
    try {
      tg.openTelegramLink(link);
      return { copied };
    } catch {
      // fall through
    }
  }

  // 2) tg://resolve — інколи краще підставляє text у compose
  const tgResolve = toTgResolveLink(link);
  if (tgResolve) {
    try {
      window.location.href = tgResolve;
      return { copied };
    } catch {
      // fall through
    }
  }

  // 3) <a target=_blank> / location — запасний шлях
  try {
    const a = document.createElement('a');
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return { copied };
  } catch {
    // fall through
  }

  window.location.href = link;
  return { copied };
}

/**
 * Відкрити чат з продавцем із заготовленим текстом.
 */
export function openSellerTelegramChat(
  username: string,
  message: string,
  tg?: TelegramWebApp,
): OpenTelegramPrefillResult {
  return openTelegramUrlWithPrefill(buildSellerTelegramLink(username, message), tg);
}

/**
 * Вибір чату з готовим текстом (коли немає @username продавця).
 * `previewUrl` — лінк для превʼю Telegram (краще короткий deep-link оголошення).
 */
export function openSellerContactViaTelegramShare(
  previewUrl: string,
  message: string,
  tg?: TelegramWebApp,
): OpenTelegramPrefillResult {
  const url = previewUrl.trim();
  const text = message.trim();
  // url окремо від text — так ?text= коротший і не відвалюється
  const shareUrl = url
    ? `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`
    : `https://t.me/share/url?text=${encodeURIComponent(text)}`;
  return openTelegramUrlWithPrefill(shareUrl, tg);
}

export function openTelegramDeepLink(link: string, tg?: TelegramWebApp): void {
  const hasPrefill = /[?&]text=/.test(link) || /\/share\/url/i.test(link);
  if (hasPrefill) {
    openTelegramUrlWithPrefill(link, tg);
    return;
  }
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(link);
    tg.HapticFeedback?.impactOccurred('medium');
  } else if (typeof window !== 'undefined') {
    window.location.href = link;
  }
}

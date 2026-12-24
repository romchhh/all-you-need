import { absoluteUrl } from '@/lib/seo';
import { listingHref } from '@/lib/urls';
import { prisma } from '@/lib/prisma';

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

export async function userHasListingContact(
  userId: number,
  profileType: 'personal' | 'business' = 'personal',
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      phone: true,
      username: true,
      businessProfile: { select: { phone: true, telegram: true } },
    },
  });
  if (!user) return false;
  if (profileType === 'business') {
    const bizPhone = (user.businessProfile?.phone || '').trim();
    const bizTg = (user.businessProfile?.telegram || '').trim();
    if (bizPhone || bizTg) return true;
  }
  return Boolean((user.phone || '').trim() || (user.username || '').trim());
}

export async function listingContactFlags(userId: number): Promise<{
  personal: boolean;
  business: boolean;
}> {
  const [personal, business] = await Promise.all([
    userHasListingContact(userId, 'personal'),
    userHasListingContact(userId, 'business'),
  ]);
  return { personal, business };
}

export function listingContactError(lang: string): string {
  return lang === 'ru'
    ? 'Добавьте телефон или Telegram в профиле, чтобы покупатели могли с вами связаться.'
    : 'Додайте телефон або Telegram у профілі, щоб покупці могли з вами звʼязатися.';
}

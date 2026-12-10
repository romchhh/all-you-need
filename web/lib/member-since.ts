import type { Lang } from '@/lib/i18n';

/** Human tenure on the platform, e.g. "2 роки на платформі". */
export function formatOnPlatform(since: Date | string | null | undefined, lang: Lang): string {
  if (!since) return '';
  const start = since instanceof Date ? since : new Date(since);
  if (Number.isNaN(start.getTime())) return '';

  const uk = lang === 'uk';
  const now = new Date();
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) months = 0;

  if (months < 1) {
    const days = Math.max(
      0,
      Math.floor((now.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)),
    );
    if (days <= 1) {
      return uk ? 'На платформі з сьогодні' : 'На платформе с сегодня';
    }
    if (days < 7) {
      return uk ? `На платформі ${days} дн.` : `На платформе ${days} дн.`;
    }
    return uk ? 'Менше місяця на платформі' : 'Меньше месяца на платформе';
  }

  if (months < 12) {
    const n = months;
    if (uk) {
      const form = n === 1 ? 'місяць' : n >= 2 && n <= 4 ? 'місяці' : 'місяців';
      return `${n} ${form} на платформі`;
    }
    const form = n === 1 ? 'месяц' : n >= 2 && n <= 4 ? 'месяца' : 'месяцев';
    return `${n} ${form} на платформе`;
  }

  const years = Math.floor(months / 12);
  if (uk) {
    const form = years === 1 ? 'рік' : years >= 2 && years <= 4 ? 'роки' : 'років';
    return `${years} ${form} на платформі`;
  }
  const form = years === 1 ? 'год' : years >= 2 && years <= 4 ? 'года' : 'лет';
  return `${years} ${form} на платформе`;
}

/** Calendar label: "березень 2024" / "март 2024". */
export function formatMemberSinceMonth(since: Date | string | null | undefined, lang: Lang): string {
  if (!since) return '';
  const start = since instanceof Date ? since : new Date(since);
  if (Number.isNaN(start.getTime())) return '';
  return start.toLocaleDateString(lang === 'uk' ? 'uk-UA' : 'ru-RU', {
    month: 'long',
    year: 'numeric',
  });
}

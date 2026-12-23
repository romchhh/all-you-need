const AUTHOR_MARK = '👤';
const LINK_MARK = '🔗';

const SEARCH_META_LINE_RE =
  /(?:^|\n)\s*(?:👤\s*(?:Автор|Author):\s*@[\w\d_]+|🔗\s*(?:Оригінальне оголошення|Оригинальное объявление|Original)[^\n]*)/gi;

export function stripListingSearchMeta(description: string): string {
  const raw = description || '';
  let cut = raw.length;
  const authorAt = raw.indexOf(AUTHOR_MARK);
  const linkAt = raw.indexOf(LINK_MARK);
  if (authorAt >= 0) cut = Math.min(cut, authorAt);
  if (linkAt >= 0) cut = Math.min(cut, linkAt);
  const sliced = cut < raw.length ? raw.slice(0, cut) : raw;
  return sliced.replace(SEARCH_META_LINE_RE, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const AGGREGATOR_USERNAMES = new Set([
  'parser_bot',
  'tradeground',
  'tradeground_seller',
  'tradeground_seller2',
  'tradeground_seller3',
]);

function extraAggregatorUsernames(): Set<string> {
  const names = new Set(AGGREGATOR_USERNAMES);
  const extra = process.env.NEXT_PUBLIC_PARSER_AGGREGATOR_USERNAMES || process.env.PARSER_AGGREGATOR_USERNAMES || '';
  for (const part of extra.split(',')) {
    const value = part.trim().replace(/^@/, '').toLowerCase();
    if (value) names.add(value);
  }
  for (const key of [
    'NEXT_PUBLIC_PARSER_ACCOUNT_1_USERNAME',
    'NEXT_PUBLIC_PARSER_ACCOUNT_2_USERNAME',
    'NEXT_PUBLIC_PARSER_ACCOUNT_3_USERNAME',
    'PARSER_ACCOUNT_1_USERNAME',
    'PARSER_ACCOUNT_2_USERNAME',
    'PARSER_ACCOUNT_3_USERNAME',
  ]) {
    const value = (process.env[key] || '').trim().replace(/^@/, '').toLowerCase();
    if (value) names.add(value);
  }
  return names;
}

export function isAggregatorSellerUsername(username?: string | null): boolean {
  const value = (username || '').trim().replace(/^@/, '').toLowerCase();
  return Boolean(value) && extraAggregatorUsernames().has(value);
}

export function extractAuthorUsername(description: string): string | null {
  const match = (description || '').match(/👤\s*(?:Автор|Author):\s*@([\w\d_]+)/i);
  return match?.[1] || null;
}

export function resolveListingContactUsername(opts: {
  sellerUsername?: string | null;
  description?: string | null;
  businessTelegram?: string | null;
}): string | null {
  const author = extractAuthorUsername(opts.description || '');
  if (author) return author;

  const seller = (opts.sellerUsername || '').trim().replace(/^@/, '');
  if (seller && !isAggregatorSellerUsername(seller)) return seller;

  const business = (opts.businessTelegram || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '');
  if (business && !business.includes('/') && !isAggregatorSellerUsername(business)) return business;
  return null;
}

export function extractOriginalPostUrl(description: string): string | null {
  const raw = description || '';
  const marked = raw.match(/🔗[^\n]*(https?:\/\/[^\s]+|t\.me\/[^\s]+)/i);
  const candidate = marked?.[1] || raw.match(/https?:\/\/t\.me\/[^\s]+/i)?.[0] || null;
  if (!candidate) return null;
  const cleaned = candidate.replace(/[.,;:!?)]+$/, '');
  return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
}

export function searchTokens(search: string): string[] {
  const trimmed = search.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2) return [];
  if (trimmed.length > 80) return [trimmed.slice(0, 80)];
  const parts = trimmed
    .split(' ')
    .map((token) => token.replace(/[%_]/g, ''))
    .filter((token) => token.length >= 2);
  if (parts.length === 0) {
    return [trimmed.replace(/[%_]/g, '').slice(0, 80)].filter((token) => token.length >= 2);
  }
  return parts.slice(0, 6);
}

export function expandCyrillicSearchForms(token: string): string[] {
  const base = token.toLowerCase().replace(/[%_]/g, '').trim();
  if (base.length < 4 || !/^[а-яёіїєґ]+$/u.test(base)) return [base].filter(Boolean);
  const forms = new Set<string>([base]);
  if (/[аяое]$/u.test(base)) {
    const stem = base.slice(0, -1);
    for (const ending of ['а', 'я', 'ы', 'и', 'у', 'ю', 'е', 'і', 'ой', 'ою', 'ей', 'ею']) {
      if (stem.length + ending.length >= 3) forms.add(stem + ending);
    }
  }
  return Array.from(forms);
}

import { foldCityKey, normalizeCityInput } from '@/lib/city/cityNormalization';
import { isPostgres, sqlLikeOp } from '@/lib/dbSql';

export function normalizeCyrillicToLower(text: string): string {
  return text.toLowerCase();
}

/** LIKE/ILIKE contains-pattern; strips %/_ so user input cannot widen the match. */
export function sqlLikeContainsPattern(term: string): string {
  return `%${term.trim().replace(/[%_]/g, '')}%`;
}

const AUTHOR_MARK = '👤';
const LINK_MARK = '🔗';

/**
 * SQL-вираз опису для LIKE-пошуку.
 * Не використовуємо regexp_replace: PostgreSQL не приймає PCRE `(?m)` / `\s`
 * і валить увесь /api/listings?search= (каталог без search при цьому живий).
 * Ріжемо текст до «👤» / «🔗», щоб рядок автора не займав усю вибірку.
 */
export function sqlListingSearchableDescription(alias = 'l'): string {
  const desc = `COALESCE(${alias}.description, '')`;
  if (isPostgres()) {
    return `(CASE
      WHEN strpos(${desc}, '${AUTHOR_MARK}') > 0 OR strpos(${desc}, '${LINK_MARK}') > 0
      THEN substring(${desc} from 1 for (
        CASE
          WHEN strpos(${desc}, '${AUTHOR_MARK}') = 0 THEN strpos(${desc}, '${LINK_MARK}')
          WHEN strpos(${desc}, '${LINK_MARK}') = 0 THEN strpos(${desc}, '${AUTHOR_MARK}')
          ELSE LEAST(strpos(${desc}, '${AUTHOR_MARK}'), strpos(${desc}, '${LINK_MARK}'))
        END
      ) - 1)
      ELSE ${desc}
    END)`;
  }
  return `(CASE
    WHEN instr(${desc}, '${AUTHOR_MARK}') > 0 OR instr(${desc}, '${LINK_MARK}') > 0
    THEN substr(
      ${desc},
      1,
      min(
        CASE WHEN instr(${desc}, '${AUTHOR_MARK}') = 0 THEN length(${desc}) + 1 ELSE instr(${desc}, '${AUTHOR_MARK}') END,
        CASE WHEN instr(${desc}, '${LINK_MARK}') = 0 THEN length(${desc}) + 1 ELSE instr(${desc}, '${LINK_MARK}') END
      ) - 1
    )
    ELSE ${desc}
  END)`;
}

/** Рядки метаданих парсера — не мають впливати на пошук (інакше @bmw знаходить усі його оголошення). */
const SEARCH_META_LINE_RE =
  /(?:^|\n)\s*(?:👤\s*(?:Автор|Author):\s*@[\w\d_]+|🔗\s*(?:Оригінальне оголошення|Оригинальное объявление|Original)[^\n]*)/gi;

/** Опис без «👤 Автор» / «🔗 оригінал» для матчу пошуку. */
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

/** Слова запиту (2+ символи). Кілька слів матчаться разом, не лише як суцільна фраза. */
export function searchTokens(search: string): string[] {
  const trimmed = search.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2) return [];
  if (trimmed.length > 80) return [trimmed.slice(0, 80)];
  const parts = trimmed
    .split(' ')
    .map((token) => token.replace(/[%_]/g, ''))
    .filter((token) => token.length >= 2);
  if (parts.length === 0) return [trimmed.replace(/[%_]/g, '').slice(0, 80)].filter((t) => t.length >= 2);
  return parts.slice(0, 6);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Легкі відмінки іменників (работа → работу/работы), без дієслів на кшталт «работает».
 * Лише для кириличних слів від 4 символів із закінченням а/я/о/е.
 */
export function expandCyrillicSearchForms(token: string): string[] {
  const base = normalizeCyrillicToLower(token).replace(/[%_]/g, '').trim();
  if (base.length < 4 || !/^[а-яёіїєґ]+$/u.test(base)) return [base].filter(Boolean);

  const forms = new Set<string>([base]);
  if (/[аяое]$/u.test(base)) {
    const stem = base.slice(0, -1);
    for (const ending of ['а', 'я', 'ы', 'и', 'у', 'ю', 'е', 'і', 'ой', 'ою', 'ей', 'ею', 'ам', 'ям', 'ами', 'ями', 'ах', 'ях']) {
      if (stem.length + ending.length >= 3) forms.add(stem + ending);
    }
  }
  return Array.from(forms);
}

/** Ціле слово: «работа» ≠ «работает» / «в рабочем состоянии». */
export function textHasWholeWord(text: string, variant: string): boolean {
  const needle = normalizeCyrillicToLower(variant).replace(/[%_]/g, '').trim();
  if (needle.length < 2) return false;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}_])${escapeRegExp(needle)}([^\\p{L}\\p{N}_]|$)`, 'u');
  return re.test(text);
}

function textHasVariant(text: string, variant: string): boolean {
  return textHasWholeWord(text, variant);
}

/** Чи оголошення реально відповідає запиту (title / location / опис без ніку автора). */
export function listingMatchesSearchQuery(
  listing: { title?: string | null; description?: string | null; location?: string | null },
  search: string
): boolean {
  const tokens = searchTokens(search);
  if (tokens.length === 0) return search.trim().length < 2;

  const title = normalizeCyrillicToLower(listing.title || '');
  const location = normalizeCyrillicToLower(listing.location || '');
  const description = normalizeCyrillicToLower(stripListingSearchMeta(listing.description || ''));

  return tokens.every((token) => {
    const variants = generateSearchVariantsWithCities(token);
    const forms = new Set<string>();
    for (const variant of variants) {
      for (const form of expandCyrillicSearchForms(variant)) forms.add(form);
      forms.add(variant);
    }
    return Array.from(forms).some(
      (variant) =>
        textHasVariant(title, variant) ||
        textHasVariant(location, variant) ||
        textHasVariant(description, variant)
    );
  });
}

/** SQL-вираз: текст із пробілами замість пунктуації, з паддингом — для LIKE цілого слова. */
export function sqlSearchWordHaystack(columnExpr: string): string {
  if (isPostgres()) {
    return `(' ' || regexp_replace(lower(COALESCE(${columnExpr}, '')), '[[:space:][:punct:]]+', ' ', 'g') || ' ')`;
  }
  // Без літерала '?' — інакше Prisma/SQLite сприйме його як bind-плейсхолдер.
  return `(' ' || lower(replace(replace(replace(replace(replace(replace(COALESCE(${columnExpr}, ''), ',', ' '), '.', ' '), '!', ' '), char(63), ' '), ':', ' '), ';', ' ')) || ' ')`;
}

/** LIKE-патерн цілого слова: « работа » не ловить «работает». */
export function sqlLikeWholeWordPattern(term: string): string {
  const clean = term.trim().replace(/[%_]/g, '');
  return `% ${clean} %`;
}

/**
 * Додає текстовий матч до WHERE.
 * Кожне слово — ціле (з легкими відмінками), у title / location / описі без рядка автора.
 */
export function appendListingTextSearch(
  whereClause: string,
  params: unknown[],
  search: string,
  alias = 'l'
): string {
  const tokens = searchTokens(search);
  if (tokens.length === 0) {
    if (search.trim().length >= 2) return `${whereClause} AND 1 = 0`;
    return whereClause;
  }

  const likeOp = sqlLikeOp();
  const titleHay = sqlSearchWordHaystack(`${alias}.title`);
  const locHay = sqlSearchWordHaystack(`${alias}.location`);
  const descHay = sqlSearchWordHaystack(sqlListingSearchableDescription(alias));

  const groups = tokens.map((token) => {
    const variants = generateSearchVariantsWithCities(token);
    const forms = new Set<string>();
    for (const variant of variants) {
      forms.add(normalizeCyrillicToLower(variant).replace(/[%_]/g, '').trim());
      for (const form of expandCyrillicSearchForms(variant)) forms.add(form);
    }
    const formList = Array.from(forms).filter((form) => form.length >= 2).slice(0, 24);
    const ors = formList
      .map(() => `(${titleHay} ${likeOp} ? OR ${descHay} ${likeOp} ? OR ${locHay} ${likeOp} ?)`)
      .join(' OR ');
    for (const form of formList) {
      const pattern = sqlLikeWholeWordPattern(form);
      params.push(pattern, pattern, pattern);
    }
    return `(${ors})`;
  });

  return `${whereClause} AND ${groups.join(' AND ')}`;
}

export function generateSearchVariants(searchText: string): string[] {
  const variants = new Set<string>();
  const normalized = normalizeCyrillicToLower(searchText);

  variants.add(searchText);
  variants.add(normalized);

  if (searchText.length > 0) {
    const firstUpper = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    variants.add(firstUpper);
  }

  variants.add(searchText.toUpperCase());

  return Array.from(variants);
}

export function generateSearchVariantsWithCities(searchText: string): string[] {
  const trimmed = searchText.trim();
  const baseVariants = generateSearchVariants(trimmed || searchText).filter(
    (variant) => variant.replace(/[%_]/g, '').length >= 2
  );
  if (!trimmed || /\s/.test(trimmed)) return baseVariants;

  const extra = new Set(baseVariants);
  const normalizedCity = normalizeCityInput(trimmed);
  if (normalizedCity && normalizedCity !== trimmed) {
    for (const variant of generateSearchVariants(normalizedCity)) extra.add(variant);
  }
  const folded = foldCityKey(normalizedCity || trimmed);
  if (folded && folded.length >= 2 && folded !== trimmed.toLowerCase()) {
    extra.add(folded);
    extra.add(folded.charAt(0).toUpperCase() + folded.slice(1));
  }
  return Array.from(extra).filter((variant) => variant.replace(/[%_]/g, '').length >= 2);
}

import groupsJson from '@/data/parser-share-groups.json';
import { foldCityKey } from '@/lib/city/cityNormalization';

export type ParserShareGroup = {
  parserKey: string;
  title: string;
  city: string;
  kind: 'goods' | 'services';
  categorySlug: string | null;
  inviteLink: string;
  notes: string | null;
};

const PARSER_GROUPS: ParserShareGroup[] = groupsJson as ParserShareGroup[];

export function getParserShareGroups(): ParserShareGroup[] {
  return PARSER_GROUPS;
}

export function findParserShareGroup(parserKey: string): ParserShareGroup | undefined {
  const want = parserKey.trim().toLowerCase();
  return PARSER_GROUPS.find((g) => g.parserKey.toLowerCase() === want);
}

/** Стабільний id для UI (не з БД). */
export function stableParserChatId(parserKey: string): number {
  let h = 0;
  for (let i = 0; i < parserKey.length; i++) {
    h = (h * 31 + parserKey.charCodeAt(i)) >>> 0;
  }
  return 8_000_000 + (h % 1_000_000);
}

const SERVICE_CATEGORY_IDS = new Set([
  'services_work',
  'beauty_services',
  'other_services',
  'beauty_wellness',
  'beauty_health',
]);

/** Ключові слова в назві групи → категорія маркетплейсу (більшість parser-груп без categorySlug). */
const CATEGORY_TITLE_HINTS: Record<string, RegExp> = {
  auto: /\b(auto|car|cars|fahrzeug|авто|машин|motorrad|garage)\b/i,
  electronics: /\b(electro|elektronik|technik|iphone|phone|gadget|електрон|техника)\b/i,
  fashion: /\b(fashion|одежд|одежа|clothes|second\s*hand|barahlo|барахл)\b/i,
  home_garden: /\b(home|haus|garden|сад|мебел|möbel)\b/i,
  beauty_wellness: /\b(beauty|salon|hair|маникюр|красот|beauty)\b/i,
  beauty_services: /\b(beauty|salon|hair|маникюр|красот)\b/i,
  pets: /\b(pet|tier|собак|кот|cat|dog|животн)\b/i,
  kids: /\b(kind|kids|детск|baby|mam[ay])\b/i,
  sports: /\b(sport|fitness|велосипед|bike)\b/i,
};

/** Наскільки група пасує до категорії (0 = ні). */
export function shareChatCategoryAffinity(
  title: string,
  subtitle: string | null | undefined,
  categorySlug: string | null | undefined,
  catWant: string | null
): number {
  if (!catWant || catWant === 'all') return 0;
  if (categorySlug && categorySlug === catWant) return 100;

  const text = `${title} ${subtitle || ''}`;
  const direct = CATEGORY_TITLE_HINTS[catWant];
  if (direct?.test(text)) return 85;

  // Підкатегорії авто
  if (
    (catWant === 'cars' ||
      catWant === 'transportation' ||
      catWant === 'auto_services' ||
      catWant === 'motorbike') &&
    CATEGORY_TITLE_HINTS.auto.test(text)
  ) {
    return 85;
  }
  return 0;
}

/** Чи група відповідає фільтру категорії маркетплейсу. */
export function shareChatMatchesCategory(
  categorySlug: string | null | undefined,
  kind: 'goods' | 'services' | null | undefined,
  catWant: string | null,
  title?: string,
  subtitle?: string | null
): boolean {
  if (!catWant || catWant === 'all') return true;
  if (categorySlug && categorySlug === catWant) return true;
  if (title && shareChatCategoryAffinity(title, subtitle, categorySlug, catWant) > 0) {
    return true;
  }

  const slug = (categorySlug || '').toLowerCase();
  const isServiceGroup =
    kind === 'services' || slug === 'beauty_services' || slug === 'other_services';
  const wantBeauty =
    catWant === 'beauty_wellness' ||
    catWant === 'beauty_health' ||
    catWant === 'beauty_services';
  const wantService =
    wantBeauty || SERVICE_CATEGORY_IDS.has(catWant) || /service|beauty/.test(catWant);

  if (wantBeauty) return slug === 'beauty_services';
  if (wantService) return isServiceGroup;
  return !isServiceGroup;
}

function listingLooksLikeService(listingCategory: string): boolean {
  const c = (listingCategory || '').toLowerCase();
  return (
    c.includes('service') ||
    c.includes('beauty') ||
    c.includes('job') ||
    c === 'other_services'
  );
}

export function listParserShareGroupsForListing(params: {
  listingCityFold: string;
  listingCategory: string;
  categoryFilter: string | null;
  cityFilter: string | null;
}): Array<ParserShareGroup & { relevance: number; memberCount: number }> {
  const cityFilterRaw = (params.cityFilter || '').trim();
  const cityWant =
    cityFilterRaw === '__all__'
      ? ''
      : cityFilterRaw
        ? foldCityKey(cityFilterRaw)
        : params.listingCityFold
          ? foldCityKey(params.listingCityFold)
          : '';

  const catWant =
    params.categoryFilter && params.categoryFilter !== 'all' ? params.categoryFilter : null;

  const preferServices = listingLooksLikeService(params.listingCategory);

  const scored: Array<ParserShareGroup & { relevance: number; memberCount: number }> = [];

  for (const g of PARSER_GROUPS) {
    const cityFold = foldCityKey(g.city);

    if (!shareChatMatchesCategory(g.categorySlug, g.kind, catWant, g.title, g.notes)) {
      continue;
    }

    const categoryAffinity = shareChatCategoryAffinity(
      g.title,
      g.notes,
      g.categorySlug,
      catWant || params.listingCategory || null
    );

    let relevance = g.kind === 'goods' ? 20 : 10;
    if (preferServices && g.kind === 'services') relevance += 15;
    if (!preferServices && g.kind === 'goods') relevance += 15;
    // Категорія важливіша за місто — авто-групи не мають тонути під secondhand того ж міста
    relevance += categoryAffinity * 3;

    if (cityWant) {
      if (cityFold === cityWant) {
        relevance += 120;
      } else if (g.city === 'Germany' || g.city === 'Deutschland') {
        relevance += 40;
      } else if (categoryAffinity > 0) {
        relevance += 25;
      } else {
        continue;
      }
    }

    scored.push({
      ...g,
      relevance,
      memberCount: 0,
    });
  }

  scored.sort((a, b) => b.relevance - a.relevance || a.title.localeCompare(b.title));

  if (scored.length === 0 && cityWant && !catWant) {
    for (const g of PARSER_GROUPS) {
      scored.push({
        ...g,
        relevance: foldCityKey(g.city) === cityWant ? 50 : 0,
        memberCount: 0,
      });
    }
    scored.sort((a, b) => b.relevance - a.relevance || a.title.localeCompare(b.title));
  }

  return scored;
}

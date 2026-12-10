import { prisma, executeWithRetry } from '@/lib/prisma';
import { foldCityKey } from '@/lib/city/cityNormalization';
import { ensureShareChatTables } from '@/lib/share/shareChatTables';
import { normalizePgBoolean, rawRowGet, sqlBooleanIsTrue } from '@/lib/dbSql';
import {
  listParserShareGroupsForListing,
  shareChatCategoryAffinity,
  shareChatMatchesCategory,
  stableParserChatId,
} from '@/lib/share/parserShareGroups';
import { extractPublicTelegramUsername } from '@/lib/share/openShareGroup';
import { enrichShareChatsWithTelegramMeta } from '@/lib/share/telegramChatMeta';

function normalizeInviteKey(link: string): string {
  return link
    .trim()
    .replace(/\/+$/, '')
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '');
}

function rowStr(row: Record<string, unknown>, key: string): string | null {
  const raw = rawRowGet(row, key);
  if (raw == null) return null;
  const s = String(raw);
  return s ? s : null;
}

function rowNum(row: Record<string, unknown>, key: string): number {
  const n = Number(rawRowGet(row, key));
  return Number.isFinite(n) ? n : 0;
}

export type ShareChatItem = {
  id: number;
  title: string;
  subtitle: string | null;
  avatarUrl: string | null;
  cityKey: string | null;
  categorySlug: string | null;
  language: string;
  memberCount: number;
  postingAllowed: boolean;
  inviteLink: string | null;
  isSaved: boolean;
  isCustom: boolean;
  /** Група з реєстру парсера (groups.py) */
  parserKey?: string | null;
  relevance: number;
};

export async function listShareChatsForListing(params: {
  userId: number;
  listingCityFold: string;
  listingCategory: string;
  languageFilter: string | null;
  categoryFilter: string | null;
  cityFilter: string | null;
}): Promise<ShareChatItem[]> {
  await ensureShareChatTables();

  const langWant = params.languageFilter && params.languageFilter !== 'all' ? params.languageFilter : null;
  const catWant = params.categoryFilter && params.categoryFilter !== 'all' ? params.categoryFilter : null;
  const cityFilterRaw = (params.cityFilter || '').trim();
  const cityWant =
    !cityFilterRaw || cityFilterRaw === '__all__'
      ? cityFilterRaw === '__all__'
        ? ''
        : params.listingCityFold
          ? foldCityKey(params.listingCityFold)
          : ''
      : foldCityKey(cityFilterRaw);

  const items: ShareChatItem[] = [];
  const seenLinks = new Set<string>();
  const savedInviteLinks = new Set<string>();

  let custom: Array<Record<string, unknown>> = [];
  try {
    custom = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT id, title, subtitle, inviteLink, language, memberCount, catalogChatId, source, isSaved
         FROM UserShareChat
         WHERE userId = ?
         ORDER BY id DESC`,
        params.userId
      )
    )) as Array<Record<string, unknown>>;
  } catch (err) {
    console.error('[shareChatQuery] UserShareChat', err);
  }

  const savedParserKeys = new Set<string>();
  custom = custom.filter((row) => normalizePgBoolean(rawRowGet(row, 'isSaved')));

  for (const row of custom) {
    const invite = rowStr(row, 'inviteLink') || '';
    if (invite) {
      savedInviteLinks.add(invite.toLowerCase());
      savedInviteLinks.add(normalizeInviteKey(invite));
    }
    const subtitle = rowStr(row, 'subtitle') || '';
    const parserMark = subtitle.match(/^parser:(.+)$/i);
    if (parserMark?.[1]) savedParserKeys.add(parserMark[1].trim().toLowerCase());
  }

  const parserRows = listParserShareGroupsForListing({
    listingCityFold: params.listingCityFold,
    listingCategory: params.listingCategory,
    categoryFilter: params.categoryFilter,
    cityFilter: params.cityFilter,
  });

  for (const g of parserRows) {
    const linkRaw = g.inviteLink || '';
    const link = linkRaw.toLowerCase();
    const linkNorm = normalizeInviteKey(linkRaw);
    if (link) seenLinks.add(link);
    if (linkNorm) seenLinks.add(linkNorm);
    const kindLabel = g.kind === 'services' ? 'послуги' : 'товари';
    const username = extractPublicTelegramUsername(g.inviteLink);
    items.push({
      id: stableParserChatId(g.parserKey),
      title: g.title,
      subtitle: g.notes || `${g.city} · ${kindLabel}`,
      avatarUrl: username
        ? `/api/share-chats/photo?u=${encodeURIComponent(username)}`
        : null,
      cityKey: g.city,
      categorySlug: g.categorySlug,
      language: 'ru',
      memberCount: 0,
      postingAllowed: true,
      inviteLink: g.inviteLink,
      isSaved: Boolean(
        (link && savedInviteLinks.has(link)) ||
          (linkNorm && savedInviteLinks.has(linkNorm)) ||
          savedParserKeys.has(g.parserKey.trim().toLowerCase())
      ),
      isCustom: false,
      parserKey: g.parserKey,
      relevance: g.relevance + 200,
    });
  }

  let catalog: Array<Record<string, unknown>> = [];
  try {
    catalog = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT c.id, c.title, c.subtitle, c.avatarUrl, c.cityKey, c.categorySlug,
                c.language, c.memberCount, c.postingAllowed, c.inviteLink, c.sortOrder,
                CASE WHEN usc.id IS NOT NULL THEN 1 ELSE 0 END AS isSaved
         FROM ShareChatCatalog c
         LEFT JOIN UserShareChat usc
           ON usc.catalogChatId = c.id AND usc.userId = ? AND ${sqlBooleanIsTrue('usc.isSaved')}
         WHERE ${sqlBooleanIsTrue('c.isActive')}
         ORDER BY c.sortOrder ASC, c.memberCount DESC`,
        params.userId
      )
    )) as Array<Record<string, unknown>>;
  } catch (err) {
    console.error('[shareChatQuery] ShareChatCatalog', err);
  }

  for (const row of catalog) {
    const cityKey = rowStr(row, 'cityKey');
    const categorySlug = rowStr(row, 'categorySlug');
    const language = rowStr(row, 'language') || 'ru';
    const inviteLink = rowStr(row, 'inviteLink');

    const title = rowStr(row, 'title') || '';
    const subtitle = rowStr(row, 'subtitle');
    if (langWant && language !== langWant) continue;
    if (!shareChatMatchesCategory(categorySlug, null, catWant, title, subtitle)) continue;

    const categoryAffinity = shareChatCategoryAffinity(
      title,
      subtitle,
      categorySlug,
      catWant || params.listingCategory || null
    );

    if (
      cityWant &&
      cityKey &&
      foldCityKey(cityKey) !== cityWant &&
      categoryAffinity <= 0
    ) {
      continue;
    }
    if (inviteLink && seenLinks.has(inviteLink.toLowerCase())) continue;

    let relevance = rowNum(row, 'sortOrder');
    if (cityKey && params.listingCityFold && foldCityKey(cityKey) === foldCityKey(params.listingCityFold)) {
      relevance += 100;
    }
    relevance += categoryAffinity * 3;
    if (!cityKey) relevance += 10;

    const username = extractPublicTelegramUsername(inviteLink);
    const storedAvatar = rowStr(row, 'avatarUrl');

    items.push({
      id: rowNum(row, 'id'),
      title: rowStr(row, 'title') || '',
      subtitle: rowStr(row, 'subtitle'),
      avatarUrl:
        storedAvatar ||
        (username ? `/api/share-chats/photo?u=${encodeURIComponent(username)}` : null),
      cityKey,
      categorySlug,
      language,
      memberCount: rowNum(row, 'memberCount'),
      postingAllowed: normalizePgBoolean(rawRowGet(row, 'postingAllowed')),
      inviteLink,
      isSaved: normalizePgBoolean(rawRowGet(row, 'isSaved')),
      isCustom: false,
      parserKey: null,
      relevance,
    });
  }

  for (const row of custom) {
    const source = rowStr(row, 'source') || 'custom';
    if (source !== 'custom') continue;
    const inviteLink = rowStr(row, 'inviteLink');
    const inviteKey = inviteLink ? normalizeInviteKey(inviteLink) : '';
    // Не дублювати парсер/каталог з тим самим invite
    if (inviteKey && seenLinks.has(inviteKey)) continue;
    if (inviteKey) {
      seenLinks.add(inviteKey);
      seenLinks.add(inviteLink!.toLowerCase());
    }

    const username = extractPublicTelegramUsername(inviteLink);
    items.push({
      id: rowNum(row, 'id'),
      title: rowStr(row, 'title') || '',
      subtitle: rowStr(row, 'subtitle'),
      avatarUrl: username
        ? `/api/share-chats/photo?u=${encodeURIComponent(username)}`
        : null,
      cityKey: null,
      categorySlug: null,
      language: rowStr(row, 'language') || 'ru',
      memberCount: rowNum(row, 'memberCount'),
      postingAllowed: true,
      inviteLink,
      isSaved: true,
      isCustom: true,
      parserKey: null,
      relevance: 5,
    });
  }

  items.sort((a, b) => b.relevance - a.relevance || b.memberCount - a.memberCount || a.title.localeCompare(b.title));

  // Підтягнути memberCount з Telegram (аватар уже через /api/share-chats/photo)
  return enrichShareChatsWithTelegramMeta(items);
}

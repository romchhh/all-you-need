import { NextRequest, NextResponse } from 'next/server';
import { insertAnalyticsEvent } from '@/lib/analytics/analyticsStore';
import { getListingMiniAppLink } from '@/utils/botLinks';

export const dynamic = 'force-dynamic';

const ALLOWED_LINK_TYPES = new Set([
  'marketplace',
  'bot',
  'channel',
  'business_profile',
  'miniapp',
  'create_listing',
]);

/** Public website (web.tradegrnd.com) — not the Mini App host. */
function resolveWebSiteUrl(): string {
  const env =
    process.env.WEB_SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    '';
  if (env.trim()) return env.replace(/\/$/, '');
  return 'https://web.tradegrnd.com';
}

function botBaseUrl(): string {
  const botUrl = process.env.NEXT_PUBLIC_BOT_URL;
  const botUsername = process.env.NEXT_PUBLIC_BOT_USERNAME || process.env.BOT_USERNAME;
  if (botUrl?.trim()) return botUrl.replace(/\/$/, '');
  if (botUsername?.trim()) return `https://t.me/${botUsername.replace(/^@/, '')}`;
  return 'https://t.me/TradeGroundBot';
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const listingIdRaw = searchParams.get('listingId');
  const linkType = (searchParams.get('linkType') || '').trim();
  const lang = searchParams.get('lang') === 'uk' ? 'uk' : 'ru';

  if (!listingIdRaw || !ALLOWED_LINK_TYPES.has(linkType)) {
    return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
  }

  const listingId = parseInt(listingIdRaw, 10);
  if (Number.isNaN(listingId) || listingId <= 0) {
    return NextResponse.json({ error: 'Invalid listingId' }, { status: 400 });
  }

  const channelUrl = searchParams.get('channelUrl');

  try {
    await insertAnalyticsEvent({
      eventName: 'author_notify_click',
      eventGroup: 'engagement',
      entityType: 'listing',
      entityId: String(listingId),
      metadata: {
        linkType,
        lang,
        source: 'author_notify_dm',
      },
    });
  } catch (error) {
    console.error('[analytics/outbound]', error);
  }

  const webSite = resolveWebSiteUrl();

  let destination: string;
  switch (linkType) {
    case 'marketplace':
      destination = `${webSite}/listing/${listingId}?ref=author_dm_marketplace`;
      break;
    case 'bot':
      destination = `${botBaseUrl()}?start=listing_${listingId}`;
      break;
    case 'miniapp':
      destination = getListingMiniAppLink(listingId);
      break;
    case 'business_profile': {
      const botUsername = (
        process.env.NEXT_PUBLIC_BOT_USERNAME ||
        process.env.BOT_USERNAME ||
        ''
      ).replace(/^@/, '');
      destination = botUsername
        ? `https://t.me/${botUsername}/app?startapp=business`
        : `${botBaseUrl()}?startapp=business`;
      break;
    }
    case 'create_listing': {
      const botUsername = (
        process.env.NEXT_PUBLIC_BOT_USERNAME ||
        process.env.BOT_USERNAME ||
        ''
      ).replace(/^@/, '');
      destination = botUsername
        ? `https://t.me/${botUsername}/app?startapp=create`
        : `${botBaseUrl()}?startapp=create`;
      break;
    }
    case 'channel': {
      const target = (channelUrl || '').trim();
      if (!target.startsWith('http')) {
        return NextResponse.json({ error: 'channelUrl required' }, { status: 400 });
      }
      destination = target;
      break;
    }
    default:
      destination = `${webSite}/listing/${listingId}`;
  }

  return NextResponse.redirect(destination, 302);
}

import { WEB_CATEGORIES } from '@/lib/categories';
import { absoluteUrl, getSiteUrl, SITE_NAME, SITE_TAGLINE_RU, SITE_TAGLINE_UK } from '@/lib/seo';

export const revalidate = 3600;

/** LLM-oriented site brief — https://llmstxt.org/ */
export async function GET() {
  const site = getSiteUrl();
  const categories = WEB_CATEGORIES.map(
    (c) => `- [${c.slug}](${absoluteUrl(`/c/${c.slug}`)})`,
  ).join('\n');

  const body = `# ${SITE_NAME}

> ${SITE_TAGLINE_RU}
> ${SITE_TAGLINE_UK}

TradeGround is a marketplace for classifieds, services and business profiles in Germany.
Languages: Russian (default), Ukrainian. Currency: EUR.

## Site

- Home: ${site}/
- Categories: ${absoluteUrl('/categories')}
- Search: ${absoluteUrl('/search')}?q=
- Businesses: ${absoluteUrl('/businesses')}
- Login: ${absoluteUrl('/login')}
- About: ${absoluteUrl('/about')}
- Contacts: ${absoluteUrl('/contacts')}
- Help: ${absoluteUrl('/help')}
- Rules: ${absoluteUrl('/rules')}
- Terms: ${absoluteUrl('/terms')}
- Privacy: ${absoluteUrl('/privacy')}
- Impressum: ${absoluteUrl('/impressum')}
- Sitemap: ${absoluteUrl('/sitemap.xml')}
- Robots: ${absoluteUrl('/robots.txt')}

## Category URLs

${categories}

## Listing URLs

Listings use SEO paths: \`/listing/{slug}-{id}\` (slug from title + numeric id).

## Optional

- Telegram bot: https://t.me/${(process.env.NEXT_PUBLIC_BOT_USERNAME || 'TradeGroundBot').replace(/^@/, '')}
- Mini App / media origin: ${process.env.NEXT_PUBLIC_APP_URL || 'https://tradegrnd.com'}

## Contact

Public marketplace pages are indexable. Private areas (\`/profile\`, \`/sell\`, \`/favorites\`, \`/api\`) should not be scraped for content.
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}

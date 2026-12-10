import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { cookies } from 'next/headers';
import { BootSplash } from '@/components/BootSplash';
import { Providers } from '@/components/Providers';
import { SiteShell } from '@/components/SiteShell';
import { LOCALE_COOKIE, isLang } from '@/lib/locale-path';
import { defaultMetadata, jsonLdScript, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import './globals.css';

const montserrat = localFont({
  src: [
    { path: '../fonts/montserrat-cyrillic-ext.woff2', weight: '100 900', style: 'normal' },
    { path: '../fonts/montserrat-cyrillic.woff2', weight: '100 900', style: 'normal' },
    { path: '../fonts/montserrat-latin-ext.woff2', weight: '100 900', style: 'normal' },
    { path: '../fonts/montserrat-latin.woff2', weight: '100 900', style: 'normal' },
  ],
  variable: '--font-montserrat',
  display: 'swap',
});

export const metadata: Metadata = defaultMetadata();

export const viewport: Viewport = {
  themeColor: '#1E201D',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const cookieLang = jar.get(LOCALE_COOKIE)?.value;
  const htmlLang = isLang(cookieLang) ? cookieLang : 'ru';

  return (
    <html lang={htmlLang} className={montserrat.variable}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLdScript([organizationJsonLd(), websiteJsonLd()])}
        />
      </head>
      <body className={montserrat.className}>
        <Providers>
          <BootSplash />
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}

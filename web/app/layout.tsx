import type { Metadata, Viewport } from 'next';
import { BootSplash } from '@/components/BootSplash';
import { Providers } from '@/components/Providers';
import { SiteShell } from '@/components/SiteShell';
import { getRequestLang } from '@/lib/request-lang';
import { defaultMetadata, jsonLdScript, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import './globals.css';

export const metadata: Metadata = defaultMetadata();

export const viewport: Viewport = {
  themeColor: '#1E201D',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const htmlLang = await getRequestLang();

  return (
    <html lang={htmlLang}>
      <head>
        <link rel="preconnect" href="https://fonts.cdnfonts.com" />
        <link href="https://fonts.cdnfonts.com/css/proxima-nova-2" rel="stylesheet" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLdScript([organizationJsonLd(), websiteJsonLd()])}
        />
      </head>
      <body>
        <Providers>
          <BootSplash lang={htmlLang} />
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}

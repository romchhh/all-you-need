import type { MetadataRoute } from 'next';
import { SITE_NAME, SITE_TAGLINE_RU } from '@/lib/seo';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_TAGLINE_RU,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1E201D',
    lang: 'ru',
    icons: [
      {
        src: '/images/mini-logo.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/images/mini-logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

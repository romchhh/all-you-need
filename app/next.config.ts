import type { NextConfig } from "next";
import {
  LISTING_MEDIA_CACHE_CONTROL,
  AVATAR_MEDIA_CACHE_CONTROL,
} from "./lib/media/listingMediaConstants";

const listingMediaCacheHeader = {
  key: 'Cache-Control',
  value: LISTING_MEDIA_CACHE_CONTROL,
};

const avatarMediaCacheHeader = {
  key: 'Cache-Control',
  value: AVATAR_MEDIA_CACHE_CONTROL,
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  // Вимкнути Server Actions для уникнення помилок
  experimental: {
    serverActions: {
      bodySizeLimit: '200mb', // Збільшено для великих ZIP файлів
    },
    optimizePackageImports: ['lucide-react'],
  },
  // Менший буфер сторінок у dev — менше RAM
  onDemandEntries: {
    maxInactiveAge: 15 * 1000,
    pagesBufferLength: 1,
  },
  // Налаштування для Next.js Image компонента
  images: {
    // Додаємо зображення з локального API
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
    // Додаємо неоптимізовані зображення для Telegram WebApp сумісності
    unoptimized: false,
    // webp only — avif коштує CPU на слабкому VPS
    formats: ['image/webp'],
    // Менше варіантів розмірів = менше роботи image optimizer
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [32, 48, 64, 96, 128, 256],
  },
  // Headers для Telegram WebApp та Ngrok сумісності
  async headers() {
    return [
      {
        source: '/api/images/:path*',
        headers: [listingMediaCacheHeader],
      },
      {
        source: '/api/parsed-images/:path*',
        headers: [listingMediaCacheHeader],
      },
      {
        source: '/listings/:path*',
        headers: [listingMediaCacheHeader],
      },
      {
        source: '/avatars/:path*',
        headers: [avatarMediaCacheHeader],
      },
      {
        source: '/business/:path*',
        headers: [avatarMediaCacheHeader],
      },
      {
        source: '/images/:path*',
        headers: [listingMediaCacheHeader],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://telegram.org https://*.ngrok-free.app",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "img-src 'self' data: https: http: blob:",
              "connect-src 'self' https: http: wss: ws:",
              "frame-ancestors 'self' https://web.telegram.org https://telegram.org",
            ].join('; '),
          },
          {
            key: 'X-Frame-Options',
            value: 'ALLOWALL',
          },
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
    ];
  },
};

export default nextConfig;

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['@prisma/client', 'prisma'],
  outputFileTracingIncludes: {
    '/*': [
      './node_modules/.prisma/client/**/*',
      './node_modules/@prisma/client/**/*',
    ],
  },
  // Next 16 otherwise writes AGENTS.md / CLAUDE.md into the app folder.
  agentRules: false,
  poweredByHeader: false,
  compress: true,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
    proxyClientMaxBodySize: '25mb',
  },
  // Google callback lives at app/api/v1/auth/google/callback (Auth.js URL rewrite there).
  async redirects() {
    return [
      { source: '/faq', destination: '/help', permanent: true },
      { source: '/uk/faq', destination: '/uk/help', permanent: true },
      { source: '/oferta', destination: '/terms', permanent: true },
      { source: '/uk/oferta', destination: '/uk/terms', permanent: true },
      { source: '/ads-rules', destination: '/rules', permanent: true },
      { source: '/uk/ads-rules', destination: '/uk/rules', permanent: true },
    ];
  },
  images: {
    // Keep transforms light — web mostly uses <img> / public URLs from Mini App.
    formats: ['image/webp'],
    deviceSizes: [640, 750, 1080, 1280],
    imageSizes: [64, 96, 128, 256],
    remotePatterns: [
      { protocol: 'https', hostname: '**.googleusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'tradegrnd.com' },
      { protocol: 'https', hostname: '**.tradegrnd.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'api.qrserver.com' },
    ],
  },
};

export default nextConfig;

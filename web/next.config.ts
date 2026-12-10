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
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  // Google Console redirect URI → Auth.js handler path
  async rewrites() {
    return [
      {
        source: '/api/v1/auth/google/callback',
        destination: '/api/auth/callback/google',
      },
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

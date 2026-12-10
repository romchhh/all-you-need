import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Next 16 otherwise writes AGENTS.md / CLAUDE.md into the app folder.
  agentRules: false,
  images: {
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

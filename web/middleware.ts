import NextAuth from 'next-auth';
import { authConfig } from '@/auth.config';

export default NextAuth(authConfig).auth;

export const config = {
  matcher: ['/sell/:path*', '/favorites/:path*', '/profile/:path*', '/cabinet/:path*'],
};

/** Google Console authorized redirect URI for web OAuth. */
export const GOOGLE_OAUTH_CALLBACK_PATH = '/api/v1/auth/google/callback';

/**
 * Resolve the redirect_uri sent to Google (authorize + token exchange).
 * Must match an Authorized redirect URI in Google Cloud Console.
 */
export function resolveGoogleRedirectUri(): string {
  const explicit = process.env.AUTH_GOOGLE_REDIRECT_URI?.trim();
  if (explicit) return explicit.replace(/\/$/, '');

  const base =
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'http://localhost:3005';

  return `${base.replace(/\/$/, '')}${GOOGLE_OAUTH_CALLBACK_PATH}`;
}

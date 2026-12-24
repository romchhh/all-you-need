/** Public Business storefront: published and not a draft. Mini App parity. */
export const publishedBusinessWhere = {
  isPublished: true,
  subscriptionStatus: { not: 'draft' },
} as const;

export function isBusinessProfilePubliclyVisible(
  profile:
    | { isPublished: boolean; subscriptionStatus: string | null }
    | null
    | undefined,
): boolean {
  return !!profile && profile.isPublished && profile.subscriptionStatus !== 'draft';
}

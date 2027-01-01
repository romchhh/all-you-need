/** Public Business storefront: published, not a draft, and approved by moderation. */
export const publishedBusinessWhere = {
  isPublished: true,
  subscriptionStatus: { not: 'draft' },
  moderationStatus: 'approved',
} as const;

export function isBusinessModerationApproved(
  status: string | null | undefined,
): boolean {
  const value = (status || 'approved').trim().toLowerCase();
  return value === 'approved' || value === '';
}

export function isBusinessProfilePubliclyVisible(
  profile:
    | {
        isPublished: boolean;
        subscriptionStatus: string | null;
        moderationStatus?: string | null;
      }
    | null
    | undefined,
): boolean {
  return (
    !!profile &&
    profile.isPublished &&
    profile.subscriptionStatus !== 'draft' &&
    isBusinessModerationApproved(profile.moderationStatus)
  );
}

/** Owner can publish listings as business only while the storefront is public. */
export function canUseBusinessListings(
  profile:
    | {
        isPublished: boolean;
        subscriptionStatus: string | null;
        moderationStatus?: string | null;
      }
    | null
    | undefined,
): boolean {
  return isBusinessProfilePubliclyVisible(profile);
}

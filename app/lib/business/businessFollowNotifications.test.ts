import { describe, expect, it } from 'vitest';

/**
 * Pure helpers mirrored from notify gating — keeps product rules documented.
 */
function shouldNotifyBusinessFollowers(params: {
  profileType?: string | null;
  hasProfile: boolean;
  isPublished: boolean | null | undefined;
  subscriptionStatus: string | null | undefined;
  alreadyNotified?: boolean;
}): { ok: boolean; reason: string } {
  const profileType = String(params.profileType || 'personal').toLowerCase();
  if (profileType !== 'business') return { ok: false, reason: 'not_business_listing' };
  if (params.alreadyNotified) return { ok: false, reason: 'already_notified' };
  if (!params.hasProfile) return { ok: false, reason: 'no_business_profile' };
  if (params.subscriptionStatus === 'draft' || params.isPublished === false) {
    return { ok: false, reason: 'business_not_public' };
  }
  return { ok: true, reason: 'ok' };
}

describe('business follow notify gating', () => {
  it('skips personal listings', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'personal',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'active',
      }).reason,
    ).toBe('not_business_listing');
  });

  it('skips hidden / deactivated business profiles', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: false,
        subscriptionStatus: 'active',
      }).reason,
    ).toBe('business_not_public');
  });

  it('skips edit / republish when already notified once', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'active',
        alreadyNotified: true,
      }).reason,
    ).toBe('already_notified');
  });

  it('allows published business listings', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'active',
      }),
    ).toEqual({ ok: true, reason: 'ok' });
  });
});

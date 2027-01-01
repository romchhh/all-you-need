import { describe, expect, it } from 'vitest';
import { isBusinessProfilePubliclyVisible } from '@/lib/businessCabinetState';

/**
 * Pure helpers mirrored from notify gating — keeps product rules documented.
 */
function shouldNotifyBusinessFollowers(params: {
  profileType?: string | null;
  hasProfile: boolean;
  isPublished: boolean | null | undefined;
  subscriptionStatus: string | null | undefined;
  listingStatus?: string | null;
  alreadyNotified?: boolean;
  moderationStatus?: string | null;
}): { ok: boolean; reason: string } {
  const profileType = String(params.profileType || 'personal').toLowerCase();
  if (profileType !== 'business') return { ok: false, reason: 'not_business_listing' };
  if (params.listingStatus != null && String(params.listingStatus) !== 'active') {
    return { ok: false, reason: 'listing_not_active' };
  }
  if (params.alreadyNotified) return { ok: false, reason: 'already_notified' };
  if (!params.hasProfile) return { ok: false, reason: 'no_business_profile' };
  if (
    !isBusinessProfilePubliclyVisible({
      subscriptionStatus: String(params.subscriptionStatus || 'draft'),
      isPublished: params.isPublished,
      moderationStatus: params.moderationStatus,
    })
  ) {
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

  it('skips draft businesses even if published flag is true', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'draft',
      }).reason,
    ).toBe('business_not_public');
  });

  it('skips non-active listings', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'active',
        listingStatus: 'pending_moderation',
      }).reason,
    ).toBe('listing_not_active');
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

  it('skips pending moderation storefronts', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'active',
        listingStatus: 'active',
        moderationStatus: 'pending',
      }).reason,
    ).toBe('business_not_public');
  });

  it('allows published business listings', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'active',
        listingStatus: 'active',
      }),
    ).toEqual({ ok: true, reason: 'ok' });
  });

  it('allows expired-but-published free business (PRO ended)', () => {
    expect(
      shouldNotifyBusinessFollowers({
        profileType: 'business',
        hasProfile: true,
        isPublished: true,
        subscriptionStatus: 'expired',
        listingStatus: 'active',
      }),
    ).toEqual({ ok: true, reason: 'ok' });
  });
});

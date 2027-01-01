import { NextRequest, NextResponse } from 'next/server';
import { join } from 'path';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { prisma } from '@/lib/prisma';
import { findUserByTelegramId } from '@/utils/userHelpers';
import { isValidServiceArea } from '@/lib/businessProfileConstants';
import {
  parsePortfolioItems,
  serializePortfolioItems,
  type PortfolioImageItem,
} from '@/lib/businessProfileSettings';
import {
  upsertBusinessProfileDraft,
  expireBusinessProfileIfNeeded,
  assignListingsToProfile,
  resolveBusinessListingIds,
  syncBusinessListingProfileTypes,
  repairFreeBusinessProfileIfNeeded,
  resolveBusinessCabinetState,
} from '@/lib/businessProfileHelpers';
import type { ListingDisplayMode } from '@/lib/businessProfileSettings';
import { normalizeInstagramForStorage, normalizeWebsiteForStorage } from '@/utils/socialLinks';
import { isBusinessProfilePubliclyVisible } from '@/lib/businessCabinetState';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

function isUploadFile(value: FormDataEntryValue | null): value is File {
  if (value == null || typeof value === 'string') return false;
  return value.size > 0;
}

async function saveUploadedFile(file: File, prefix: string): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }

  const name = file.name || '';
  const type = file.type || '';
  let ext = name.split('.').pop()?.toLowerCase() || '';
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    if (type.includes('png')) ext = 'png';
    else if (type.includes('webp')) ext = 'webp';
    else ext = 'jpg';
  }
  const filename = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
  const uploadsDir = join(process.cwd(), 'public', 'business');
  if (!existsSync(uploadsDir)) {
    mkdirSync(uploadsDir, { recursive: true });
  }
  const bytes = await file.arrayBuffer();
  writeFileSync(join(uploadsDir, filename), Buffer.from(bytes));
  return `/business/${filename}`;
}

export async function GET(request: NextRequest) {
  try {
    const telegramId = request.nextUrl.searchParams.get('telegramId');
    if (!telegramId) {
      return NextResponse.json({ error: 'telegramId is required' }, { status: 400 });
    }

    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const { ensureBusinessProfileConsistency } = await import(
      '@/lib/business/businessProfileConsistency'
    );
    const consistency = await ensureBusinessProfileConsistency(user.id);

    const profile =
      consistency.profile ??
      (await prisma.businessProfile.findUnique({
        where: { userId: user.id },
      }));

    if (!profile) {
      return NextResponse.json({ profile: null, isActive: false, isSuspended: false, hasProfile: false });
    }

    const isActive = consistency.isActive;
    const cabinetState = resolveBusinessCabinetState(profile);
    const isSuspended = cabinetState === 'suspended';

    const hasProPaymentHistory =
      (await prisma.businessSubscriptionPurchase.count({
        where: { businessProfileId: profile.id, plan: 'business_pro' },
      })) > 0;

    const subscriptionAutoRenew =
      'subscriptionAutoRenew' in profile && typeof profile.subscriptionAutoRenew === 'boolean'
        ? profile.subscriptionAutoRenew
        : true;

    /** Перемикач особистий / business — для будь-якого збереженого профілю. */
    const canAccessBusinessCabinet = true;

    const businessListingRows = (await prisma.$queryRawUnsafe(
      `SELECT id FROM Listing
       WHERE userId = ? AND COALESCE(profileType, 'personal') = 'business'`,
      user.id
    )) as Array<{ id: unknown }>;
    const businessListingIds = businessListingRows
      .map((row) => Number(row.id))
      .filter((id) => Number.isFinite(id) && id > 0);
    const { getLockedListingIdSet } = await import('@/lib/business/businessPersonalRules');
    const lockedSet = await getLockedListingIdSet(businessListingIds);

    return NextResponse.json({
      hasProfile: true,
      isActive,
      isSuspended,
      cabinetState,
      canAccessBusinessCabinet,
      isPublished: consistency.isPublic,
      ownerPublished: Boolean(profile.isPublished),
      moderationStatus: profile.moderationStatus || 'approved',
      rejectionReason: profile.rejectionReason || null,
      promotionLockedListingIds: Array.from(lockedSet),
      profile: {
        ...profile,
        subscriptionAutoRenew,
        hasProPaymentHistory,
        subscriptionEndsAt: profile.subscriptionEndsAt?.toISOString() ?? null,
        createdAt: profile.createdAt.toISOString(),
        updatedAt: profile.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('[BusinessProfile GET]', error);
    return NextResponse.json({ error: 'Failed to fetch business profile' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';

    let telegramIdRaw: string | null = null;
    let body: Record<string, unknown> = {};
    let logoPath: string | null | undefined;
    let coverPath: string | null | undefined;
    let portfolioImagesParsed: PortfolioImageItem[] | undefined;
    const portfolioPathsFromUpload: string[] = [];
    let portfolioNewDescriptions: string[] = [];
    let portfolioOrderRaw: unknown[] | undefined;

    if (contentType.includes('multipart/form-data')) {
      let form: FormData;
      try {
        form = await request.formData();
      } catch (parseError) {
        console.error('[BusinessProfile PUT] formData parse failed', parseError);
        return NextResponse.json(
          { error: 'FILE_TOO_LARGE', details: 'Request body is too large' },
          { status: 413 }
        );
      }
      telegramIdRaw = String(form.get('telegramId') || '');
      body = {
        partial: form.get('partial'),
        businessName: form.get('businessName'),
        category: form.get('category'),
        subcategory: form.get('subcategory'),
        description: form.get('description'),
        city: form.get('city'),
        address: form.get('address'),
        serviceArea: form.get('serviceArea'),
        serviceRadiusKm: form.get('serviceRadiusKm'),
        telegram: form.get('telegram'),
        phone: form.get('phone'),
        instagram: form.get('instagram'),
        website: form.get('website'),
        workingHours: form.get('workingHours'),
        plan: form.get('plan'),
        listingIds: form.get('listingIds'),
        listingDisplayMode: form.get('listingDisplayMode'),
      };
      const logoFile = form.get('logo');
      const coverFile = form.get('coverImage');
      const portfolioNew = form.getAll('portfolioNew').filter(isUploadFile);
      const portfolioKeepRaw = form.get('portfolioImages');
      const portfolioOrderField = form.get('portfolioOrder');
      const portfolioNewMetaRaw = form.get('portfolioNewMeta');
      if (portfolioKeepRaw != null && String(portfolioKeepRaw).trim() !== '') {
        try {
          portfolioImagesParsed = parsePortfolioItems(String(portfolioKeepRaw));
        } catch {
          /* keep undefined */
        }
      }
      if (portfolioOrderField != null && String(portfolioOrderField).trim() !== '') {
        try {
          const parsed = JSON.parse(String(portfolioOrderField)) as unknown;
          if (Array.isArray(parsed)) portfolioOrderRaw = parsed;
        } catch {
          portfolioOrderRaw = undefined;
        }
      }
      if (portfolioNewMetaRaw != null && String(portfolioNewMetaRaw).trim() !== '') {
        try {
          const meta = JSON.parse(String(portfolioNewMetaRaw)) as unknown;
          if (Array.isArray(meta)) {
            portfolioNewDescriptions = meta.map((entry) => {
              if (typeof entry === 'string') return entry;
              if (entry && typeof entry === 'object') {
                const desc = (entry as { description?: unknown }).description;
                return typeof desc === 'string' ? desc : '';
              }
              return '';
            });
          }
        } catch {
          portfolioNewDescriptions = [];
        }
      }
      try {
        if (isUploadFile(logoFile)) {
          logoPath = await saveUploadedFile(logoFile, 'logo');
        }
        if (isUploadFile(coverFile)) {
          coverPath = await saveUploadedFile(coverFile, 'cover');
        }
      } catch (uploadError) {
        const code = uploadError instanceof Error ? uploadError.message : '';
        if (code === 'FILE_TOO_LARGE') {
          return NextResponse.json(
            { error: 'FILE_TOO_LARGE', details: 'Image exceeds 12MB' },
            { status: 413 }
          );
        }
        console.error('[BusinessProfile PUT] image save failed', uploadError);
        return NextResponse.json(
          {
            error: 'Failed to save image',
            details: uploadError instanceof Error ? uploadError.message : String(uploadError),
          },
          { status: 500 }
        );
      }
      try {
        for (const file of portfolioNew) {
          if (!isUploadFile(file)) continue;
          const path = await saveUploadedFile(file, 'portfolio');
          portfolioPathsFromUpload.push(path);
        }
      } catch (uploadError) {
        console.error('[BusinessProfile PUT] portfolio save failed', uploadError);
        return NextResponse.json({ error: 'Failed to save portfolio image' }, { status: 500 });
      }
    } else {
      const json = await request.json();
      telegramIdRaw = String(json.telegramId || '');
      body = json;
      logoPath =
        typeof json.logo === 'string' && json.logo.trim() ? json.logo.trim() : undefined;
      coverPath =
        typeof json.coverImage === 'string' && json.coverImage.trim()
          ? json.coverImage.trim()
          : undefined;
      if (json.portfolioImages !== undefined) {
        if (Array.isArray(json.portfolioImages)) {
          portfolioImagesParsed = parsePortfolioItems(JSON.stringify(json.portfolioImages));
        } else if (typeof json.portfolioImages === 'string') {
          portfolioImagesParsed = parsePortfolioItems(json.portfolioImages);
        }
      }
    }

    if (portfolioPathsFromUpload.length > 0) {
      const uploadedItems: PortfolioImageItem[] = portfolioPathsFromUpload.map((url, index) => {
        const description = portfolioNewDescriptions[index]?.trim();
        return description ? { url, description } : { url };
      });
      const merged = [...(portfolioImagesParsed ?? []), ...uploadedItems];
      portfolioImagesParsed = parsePortfolioItems(serializePortfolioItems(merged));
    } else if (portfolioImagesParsed !== undefined) {
      portfolioImagesParsed = parsePortfolioItems(serializePortfolioItems(portfolioImagesParsed));
    }

    if (!telegramIdRaw) {
      return NextResponse.json({ error: 'telegramId is required' }, { status: 400 });
    }

    const user = await findUserByTelegramId(telegramIdRaw);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const businessName = String(body.businessName || '').trim();
    const category = String(body.category || '').trim();
    const description = String(body.description || '').trim();
    const city = String(body.city || '').trim();
    const serviceArea = String(body.serviceArea || 'city_only');
    const isPartial = body.partial === true || body.partial === 'true' || body.partial === 1 || body.partial === '1';

    if (!isPartial && (!businessName || !category || !description || !city)) {
      return NextResponse.json({ error: 'Required fields missing' }, { status: 400 });
    }

    if (serviceArea && !isValidServiceArea(serviceArea)) {
      return NextResponse.json({ error: 'Invalid service area' }, { status: 400 });
    }

    const radiusRaw = body.serviceRadiusKm;
    const serviceRadiusKm =
      radiusRaw != null && String(radiusRaw).trim() !== ''
        ? parseInt(String(radiusRaw), 10)
        : null;

    let listingIds: number[] | undefined;
    let listingDisplayMode: ListingDisplayMode | undefined;
    if (body.listingDisplayMode === 'all' || body.listingDisplayMode === 'manual') {
      listingDisplayMode = body.listingDisplayMode;
    }
    const listingIdsRaw = body.listingIds;
    if (Array.isArray(listingIdsRaw)) {
      listingIds = listingIdsRaw
        .map((id: unknown) => parseInt(String(id), 10))
        .filter((id: number) => Number.isFinite(id));
    } else if (listingIdsRaw != null && String(listingIdsRaw).trim() !== '') {
      try {
        const parsed = JSON.parse(String(listingIdsRaw)) as unknown;
        if (Array.isArray(parsed)) {
          listingIds = parsed.map((id) => parseInt(String(id), 10)).filter((id) => Number.isFinite(id));
        }
      } catch {
        listingIds = String(listingIdsRaw)
          .split(',')
          .map((id) => parseInt(id.trim(), 10))
          .filter((id) => Number.isFinite(id));
      }
    }

    const listingConfigTouched =
      listingDisplayMode !== undefined || listingIds !== undefined;
    const previousProfile = await prisma.businessProfile.findUnique({
      where: { userId: user.id },
      select: { isPublished: true, subscriptionStatus: true, moderationStatus: true },
    });

    const planRaw = body.plan;
    const plan =
      planRaw != null && String(planRaw).trim() !== '' ? String(planRaw).trim() : undefined;

    const profileId = await upsertBusinessProfileDraft(
      user.id,
      {
        businessName,
        category,
        subcategory: body.subcategory ? String(body.subcategory) : null,
        description,
        city,
        address: body.address ? String(body.address) : null,
        serviceArea: serviceArea || 'city_only',
        serviceRadiusKm: Number.isFinite(serviceRadiusKm as number) ? serviceRadiusKm : null,
        telegram: body.telegram ? String(body.telegram) : null,
        phone: body.phone ? String(body.phone) : null,
        instagram: body.instagram != null ? normalizeInstagramForStorage(String(body.instagram)) : null,
        website: body.website != null ? normalizeWebsiteForStorage(String(body.website)) : null,
        workingHours: body.workingHours ? String(body.workingHours) : null,
        logo: logoPath,
        coverImage: coverPath,
        plan: plan as 'business' | 'business_pro' | null | undefined,
        listingIds,
        listingDisplayMode,
        portfolioImages: portfolioImagesParsed,
      },
      { partial: isPartial }
    );

    const profile = await prisma.businessProfile.findUnique({ where: { id: profileId } });

    if (profile && !isPartial) {
      try {
        const { resubmitBusinessIfPublicContentChanged } = await import(
          '@/lib/business/businessModeration'
        );
        await resubmitBusinessIfPublicContentChanged(user.id, previousProfile);
      } catch (moderationError) {
        console.error('[BusinessProfile PUT] moderation resubmit failed', moderationError);
      }
    }

    if (profile) {
      try {
        const { ensureBusinessProfileConsistency } = await import(
          '@/lib/business/businessProfileConsistency'
        );
        await ensureBusinessProfileConsistency(user.id);

        // Після consistency ще раз застосовуємо ручний вибір власника —
        // щоб неактивні оголошення, перенесені з особистого, гарантовано
        // отримали profileType=business (resolve не фільтрує за status).
        let forcedLockedIds: number[] = [];
        if (listingConfigTouched) {
          const { parseListingDisplayConfig, serializeListingDisplayConfig } = await import(
            '@/lib/businessProfileSettings'
          );
          const fresh = await prisma.businessProfile.findUnique({ where: { id: profileId } });
          if (fresh && isBusinessProfilePubliclyVisible(fresh)) {
            const config = parseListingDisplayConfig(fresh.linkedListingIds);
            if (config.mode === 'manual') {
              const assignResult = await assignListingsToProfile(user.id, config.ids);
              forcedLockedIds = assignResult.forcedLockedIds;
              if (forcedLockedIds.length > 0) {
                const mergedIds = Array.from(new Set([...config.ids, ...forcedLockedIds]));
                await prisma.businessProfile.update({
                  where: { id: profileId },
                  data: {
                    linkedListingIds: serializeListingDisplayConfig('manual', mergedIds),
                    updatedAt: new Date(),
                  },
                });
              }
            } else {
              await syncBusinessListingProfileTypes(user.id);
            }
          }
        }

        if (listingConfigTouched && forcedLockedIds.length > 0) {
          return NextResponse.json({
            success: true,
            profile: await prisma.businessProfile.findUnique({ where: { id: profileId } }),
            forcedLockedIds,
            warning: 'business_promo_lock',
          });
        }
      } catch (assignError) {
        console.error('[BusinessProfile PUT] consistency failed', assignError);
      }
    }

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error('[BusinessProfile PUT]', error);
    const details = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: 'Failed to save business profile', details },
      { status: 500 }
    );
  }
}

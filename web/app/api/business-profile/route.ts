import { NextRequest, NextResponse } from 'next/server';
import { ensureBusinessModerationColumns, prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';
import { isBusinessProfilePubliclyVisible } from '@/lib/business-visibility';
import { saveBusinessImage } from '@/lib/business-media';
import { toPublicUrl } from '@/lib/media';
import {
  parsePortfolioItems,
  serializePortfolioItems,
  serializeListingDisplayConfig,
  type ListingDisplayMode,
  type PortfolioImageItem,
} from '@/lib/business-settings';
import {
  parseWorkingHoursSettings,
  serializeWorkingHoursSettings,
} from '@/lib/working-hours';
import {
  isValidBusinessSphere,
  serializeBusinessDirections,
  normalizeBusinessDirections,
  parseBusinessDirections,
} from '@/lib/business-spheres';

/**
 * Save business profile as draft only — never auto-activate / publish.
 * Activation happens via /api/business-profile/subscribe after payment (or free plan).
 */
export async function PUT(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureBusinessModerationColumns();

    const contentType = request.headers.get('content-type') || '';
    let body: Record<string, unknown> = {};
    let logoPath: string | undefined;
    let coverPath: string | undefined;
    const portfolioNewPaths: string[] = [];

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      body = {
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
        portfolioKeep: form.get('portfolioKeep'),
        listingDisplayMode: form.get('listingDisplayMode'),
        listingIds: form.get('listingIds'),
      };
      const logoFile = form.get('logo');
      const coverFile = form.get('coverImage');
      if (logoFile instanceof Blob && logoFile.size > 0) {
        logoPath = await saveBusinessImage(logoFile, 'logo');
      }
      if (coverFile instanceof Blob && coverFile.size > 0) {
        coverPath = await saveBusinessImage(coverFile, 'cover');
      }
      for (const entry of form.getAll('portfolioNew')) {
        if (entry instanceof Blob && entry.size > 0) {
          portfolioNewPaths.push(await saveBusinessImage(entry, 'cover'));
        }
      }
    } else {
      body = await request.json();
    }

    const businessName = String(body.businessName || '').trim();
    const category = String(body.category || '').trim();
    const description = String(body.description || '').trim();
    const city = String(body.city || '').trim();

    const lang = await getRequestLang();
    if (!businessName || !category || !description || !city) {
      return NextResponse.json(
        { error: apiError(lang, 'Заповніть обовʼязкові поля', 'Заполните обязательные поля') },
        { status: 400 },
      );
    }
    if (isValidBusinessSphere(category)) {
      const directions = normalizeBusinessDirections(
        category,
        parseBusinessDirections(body.subcategory ? String(body.subcategory) : null),
      );
      if (directions.length === 0) {
        return NextResponse.json(
          { error: apiError(lang, 'Оберіть хоча б один напрям', 'Выберите хотя бы одно направление') },
          { status: 400 },
        );
      }
      body.subcategory = serializeBusinessDirections(directions);
    }

    const existing = await prisma.businessProfile.findUnique({ where: { userId } });
    const keepActive =
      existing?.subscriptionStatus === 'active' &&
      (existing.subscriptionEndsAt == null || existing.subscriptionEndsAt.getTime() > Date.now());

    let workingHours: string | undefined;
    if (body.workingHours != null && String(body.workingHours).trim()) {
      try {
        const parsed = parseWorkingHoursSettings(String(body.workingHours));
        workingHours = serializeWorkingHoursSettings(parsed);
      } catch {
        workingHours = String(body.workingHours);
      }
    }

    let portfolioImages: string | undefined;
    if (body.portfolioKeep != null || portfolioNewPaths.length > 0) {
      const kept = parsePortfolioItems(
        typeof body.portfolioKeep === 'string'
          ? body.portfolioKeep
          : body.portfolioKeep
            ? JSON.stringify(body.portfolioKeep)
            : existing?.portfolioImages,
      );
      const added: PortfolioImageItem[] = portfolioNewPaths.map((url) => ({ url }));
      portfolioImages = serializePortfolioItems([...kept, ...added]);
    } else if (body.portfolioImages != null) {
      portfolioImages = serializePortfolioItems(
        parsePortfolioItems(
          typeof body.portfolioImages === 'string'
            ? body.portfolioImages
            : JSON.stringify(body.portfolioImages),
        ),
      );
    }

    let linkedListingIds: string | undefined;
    if (body.listingDisplayMode != null || body.listingIds != null) {
      const mode = (String(body.listingDisplayMode || 'all') === 'manual' ? 'manual' : 'all') as ListingDisplayMode;
      let ids: number[] = [];
      if (mode === 'manual') {
        const raw = body.listingIds;
        if (Array.isArray(raw)) {
          ids = raw.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0);
        } else if (typeof raw === 'string' && raw.trim()) {
          try {
            const parsed = JSON.parse(raw) as unknown;
            if (Array.isArray(parsed)) {
              ids = parsed.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0);
            }
          } catch {
            ids = raw.split(',').map((x) => Number(x.trim())).filter((n) => Number.isFinite(n) && n > 0);
          }
        }
        // Mark selected listings as business only while the storefront is public.
        if (isBusinessProfilePubliclyVisible(existing)) {
          for (const lid of ids) {
            await prisma.$executeRawUnsafe(
              `UPDATE "Listing" SET "profileType" = 'business', "updatedAt" = NOW()
               WHERE "userId" = ? AND id = ?`,
              userId,
              lid,
            );
          }
        }
      } else {
        // all mode — leave profileType as-is; store config
      }
      linkedListingIds = serializeListingDisplayConfig(mode, ids);
    }

    const data = {
      businessName,
      category,
      subcategory: body.subcategory ? String(body.subcategory) : null,
      description,
      city,
      address: body.address ? String(body.address) : null,
      serviceArea: String(body.serviceArea || 'city_only'),
      serviceRadiusKm:
        String(body.serviceArea || '') === 'city_radius' && Number(body.serviceRadiusKm) > 0
          ? Math.min(200, Math.round(Number(body.serviceRadiusKm)))
          : null,
      telegram: body.telegram ? String(body.telegram) : null,
      phone: body.phone ? String(body.phone) : null,
      instagram: body.instagram ? String(body.instagram) : null,
      website: body.website ? String(body.website) : null,
      ...(workingHours !== undefined ? { workingHours } : {}),
      ...(portfolioImages !== undefined ? { portfolioImages } : {}),
      ...(linkedListingIds !== undefined ? { linkedListingIds } : {}),
      ...(logoPath ? { logo: logoPath } : {}),
      ...(coverPath ? { coverImage: coverPath } : {}),
      ...(keepActive
        ? {}
        : {
            isPublished: false,
            subscriptionStatus: existing?.subscriptionStatus === 'active' ? 'expired' : 'draft',
          }),
    };

    const profile = await prisma.businessProfile.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
        isPublished: false,
        subscriptionStatus: 'draft',
      },
      update: data,
    });

    if (keepActive) {
      const { resubmitWebBusinessIfPublicContentChanged } = await import('@/lib/business-moderation');
      await resubmitWebBusinessIfPublicContentChanged(userId, existing);
    }

    const fresh = await prisma.businessProfile.findUnique({ where: { id: profile.id } });

    return NextResponse.json({
      ok: true,
      id: profile.id,
      subscriptionStatus: fresh?.subscriptionStatus ?? profile.subscriptionStatus,
      isPublished: fresh?.isPublished ?? profile.isPublished,
      moderationStatus: fresh?.moderationStatus ?? profile.moderationStatus,
      logo: (fresh ?? profile).logo ? toPublicUrl((fresh ?? profile).logo) : null,
      coverImage: (fresh ?? profile).coverImage ? toPublicUrl((fresh ?? profile).coverImage) : null,
      portfolioImages: parsePortfolioItems((fresh ?? profile).portfolioImages).map((i) => ({
        ...i,
        url: toPublicUrl(i.url) || i.url,
      })),
      workingHours: (fresh ?? profile).workingHours,
      linkedListingIds: (fresh ?? profile).linkedListingIds,
    });
  } catch (error) {
    console.error('[PUT /api/business-profile]', error);
    const msg = error instanceof Error ? error.message : '';
    if (msg === 'FILE_TOO_LARGE') {
      return NextResponse.json({ error: 'Файл завеликий (макс. 12 МБ)' }, { status: 413 });
    }
    return NextResponse.json({ error: 'Save failed' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureBusinessModerationColumns();

    const profile = await prisma.businessProfile.findUnique({ where: { userId } });
    if (!profile) {
      return NextResponse.json({ profile: null });
    }

    const listings = await prisma.listing.findMany({
      where: { userId, status: { in: ['active', 'approved', 'pending_moderation'] } },
      select: { id: true, title: true, profileType: true, status: true },
      orderBy: { id: 'desc' },
      take: 100,
    });

    return NextResponse.json({
      profile: {
        ...profile,
        logoUrl: profile.logo ? toPublicUrl(profile.logo) : null,
        coverUrl: profile.coverImage ? toPublicUrl(profile.coverImage) : null,
        portfolio: parsePortfolioItems(profile.portfolioImages).map((i) => ({
          ...i,
          url: toPublicUrl(i.url) || i.url,
        })),
        subscriptionEndsAt: profile.subscriptionEndsAt?.toISOString() ?? null,
      },
      listings,
    });
  } catch (error) {
    console.error('[GET /api/business-profile]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';

export async function PUT(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const businessName = String(body.businessName || '').trim();
    const category = String(body.category || '').trim();
    const description = String(body.description || '').trim();
    const city = String(body.city || '').trim();

    if (!businessName || !category || !description || !city) {
      return NextResponse.json({ error: 'Заповніть обовʼязкові поля' }, { status: 400 });
    }

    const data = {
      businessName,
      category,
      subcategory: body.subcategory ? String(body.subcategory) : null,
      description,
      city,
      address: body.address ? String(body.address) : null,
      serviceArea: String(body.serviceArea || 'city_only'),
      telegram: body.telegram ? String(body.telegram) : null,
      phone: body.phone ? String(body.phone) : null,
      instagram: body.instagram ? String(body.instagram) : null,
      website: body.website ? String(body.website) : null,
      isPublished: true,
      subscriptionStatus: 'active',
    };

    const profile = await prisma.businessProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });

    return NextResponse.json({ ok: true, id: profile.id });
  } catch (error) {
    console.error('[PUT /api/business-profile]', error);
    return NextResponse.json({ error: 'Save failed' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { cityLabel } from '@/lib/cities';
import { getRequestLang } from '@/lib/request-lang';
import { publishedBusinessWhere } from '@/lib/business-visibility';

export async function GET() {
  const userId = await requireSessionUserId();
  if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const lang = await getRequestLang();
  const rows = await prisma.businessFollow.findMany({
    where: { followerUserId: userId, businessProfile: publishedBusinessWhere },
    orderBy: { createdAt: 'desc' },
    select: {
      businessProfile: {
        select: { id: true, businessName: true, city: true },
      },
    },
  });
  return NextResponse.json({
    businesses: rows.map((row) => ({
      id: row.businessProfile.id,
      name: row.businessProfile.businessName,
      city: cityLabel(row.businessProfile.city || '—', lang),
    })),
  });
}

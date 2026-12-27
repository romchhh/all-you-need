import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/utils/adminAuth';

export async function GET(request: NextRequest) {
  try {
    // Перевірка авторизації адміністратора
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const period = searchParams.get('period') || 'week'; // day, week, month, all

    // Визначаємо дату початку періоду
    const now = new Date();
    let startDate = new Date();
    
    switch (period) {
      case 'day':
        startDate.setDate(now.getDate() - 1);
        break;
      case 'week':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      case 'all':
        startDate = new Date(0); // Від початку часів
        break;
    }

    const startDateStr = startDate.toISOString().replace('T', ' ').substring(0, 19);

    // Статистика по пакетам оголошень
    const packagesStats = await prisma.$queryRawUnsafe(`
      SELECT 
        COUNT(*) as totalPurchases,
        SUM(CASE WHEN paymentMethod = 'balance' THEN price ELSE 0 END) as balanceRevenue,
        SUM(CASE WHEN paymentMethod = 'direct' AND status = 'completed' THEN price ELSE 0 END) as directRevenue,
        SUM(price) as totalRevenue
      FROM ListingPackagePurchase
      WHERE createdAt >= ?
    `, startDateStr) as Array<{
      totalPurchases: number;
      balanceRevenue: number;
      directRevenue: number;
      totalRevenue: number;
    }>;

    // Статистика по промо
    const promotionsStats = await prisma.$queryRawUnsafe(`
      SELECT 
        COUNT(*) as totalPurchases,
        SUM(CASE WHEN paymentMethod = 'balance' THEN price ELSE 0 END) as balanceRevenue,
        SUM(CASE WHEN paymentMethod = 'direct' AND status = 'active' THEN price ELSE 0 END) as directRevenue,
        SUM(price) as totalRevenue,
        promotionType,
        COUNT(*) as count
      FROM PromotionPurchase
      WHERE createdAt >= ?
      GROUP BY promotionType
    `, startDateStr) as Array<{
      totalPurchases: number;
      balanceRevenue: number;
      directRevenue: number;
      totalRevenue: number;
      promotionType: string;
      count: number;
    }>;

    // Загальна статистика по промо
    const totalPromotionsStats = await prisma.$queryRawUnsafe(`
      SELECT 
        COUNT(*) as totalPurchases,
        SUM(CASE WHEN paymentMethod = 'balance' THEN price ELSE 0 END) as balanceRevenue,
        SUM(CASE WHEN paymentMethod = 'direct' AND status = 'active' THEN price ELSE 0 END) as directRevenue,
        SUM(price) as totalRevenue
      FROM PromotionPurchase
      WHERE createdAt >= ?
    `, startDateStr) as Array<{
      totalPurchases: number;
      balanceRevenue: number;
      directRevenue: number;
      totalRevenue: number;
    }>;

    // Статистика по поповненням балансу
    const balanceTopUpsStats = await prisma.$queryRawUnsafe(`
      SELECT 
        COUNT(*) as totalTopUps,
        SUM(amountEur) as totalAmount
      FROM Payment
      WHERE status = 'success' AND createdAt >= ?
    `, startDateStr) as Array<{
      totalTopUps: number;
      totalAmount: number;
    }>;

    // Статистика по днях (для графіка)
    const dailyStats = await prisma.$queryRawUnsafe(`
      SELECT 
        DATE(createdAt) as date,
        SUM(amountEur) as amount,
        'topup' as type
      FROM Payment
      WHERE status = 'success' AND createdAt >= ?
      GROUP BY DATE(createdAt)
      
      UNION ALL
      
      SELECT 
        DATE(createdAt) as date,
        SUM(price) as amount,
        'package' as type
      FROM ListingPackagePurchase
      WHERE createdAt >= ?
      GROUP BY DATE(createdAt)
      
      UNION ALL
      
      SELECT 
        DATE(createdAt) as date,
        SUM(price) as amount,
        'promotion' as type
      FROM PromotionPurchase
      WHERE createdAt >= ?
      GROUP BY DATE(createdAt)
      
      ORDER BY date DESC
      LIMIT 30
    `, startDateStr, startDateStr, startDateStr) as Array<{
      date: string;
      amount: number;
      type: string;
    }>;

    const pick = (row: Record<string, unknown> | undefined, key: string) => {
      if (!row) return 0;
      const value = row[key] ?? row[key.toLowerCase()];
      return Number(value || 0);
    };

    const packagesRow = (packagesStats[0] || {}) as Record<string, unknown>;
    const packagesData = {
      totalPurchases: pick(packagesRow, 'totalPurchases'),
      balanceRevenue: pick(packagesRow, 'balanceRevenue'),
      directRevenue: pick(packagesRow, 'directRevenue'),
      totalRevenue: pick(packagesRow, 'totalRevenue'),
    };

    const promotionsRow = (totalPromotionsStats[0] || {}) as Record<string, unknown>;
    const totalPromotionsData = {
      totalPurchases: pick(promotionsRow, 'totalPurchases'),
      balanceRevenue: pick(promotionsRow, 'balanceRevenue'),
      directRevenue: pick(promotionsRow, 'directRevenue'),
      totalRevenue: pick(promotionsRow, 'totalRevenue'),
    };

    const topUpsRow = (balanceTopUpsStats[0] || {}) as Record<string, unknown>;
    const balanceTopUpsData = {
      totalTopUps: pick(topUpsRow, 'totalTopUps'),
      totalAmount: pick(topUpsRow, 'totalAmount'),
    };

    const totalRevenue =
      packagesData.directRevenue +
      totalPromotionsData.directRevenue +
      balanceTopUpsData.totalAmount;

    return NextResponse.json({
      period,
      packages: {
        totalPurchases: Number(packagesData.totalPurchases || 0),
        balanceRevenue: Number(packagesData.balanceRevenue || 0),
        directRevenue: Number(packagesData.directRevenue || 0),
        totalRevenue: Number(packagesData.totalRevenue || 0),
      },
      promotions: {
        totalPurchases: Number(totalPromotionsData.totalPurchases || 0),
        balanceRevenue: Number(totalPromotionsData.balanceRevenue || 0),
        directRevenue: Number(totalPromotionsData.directRevenue || 0),
        totalRevenue: Number(totalPromotionsData.totalRevenue || 0),
        byType: promotionsStats.map((stat) => {
          const row = stat as unknown as Record<string, unknown>;
          return {
            type: String(row.promotionType ?? row.promotiontype ?? ''),
            count: pick(row, 'count'),
            revenue: pick(row, 'totalRevenue'),
          };
        }),
      },
      balanceTopUps: {
        totalTopUps: Number(balanceTopUpsData.totalTopUps || 0),
        totalAmount: Number(balanceTopUpsData.totalAmount || 0),
      },
      totalRevenue,
      dailyStats: dailyStats.map((stat) => {
        const row = stat as unknown as Record<string, unknown>;
        return {
          date: String(row.date ?? ''),
          amount: pick(row, 'amount'),
          type: String(row.type ?? ''),
        };
      }),
    });
  } catch (error) {
    console.error('Error fetching finance stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch finance statistics' },
      { status: 500 }
    );
  }
}

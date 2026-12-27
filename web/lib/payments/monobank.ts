import { prisma } from '@/lib/prisma';

const MONOBANK_API_URL = process.env.MONOBANK_API_URL || 'https://api.monobank.ua';
const MONOBANK_TOKEN = process.env.MONOBANK_TOKEN;
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXTAUTH_URL ||
  process.env.WEBAPP_URL ||
  'http://localhost:3005';

export type WebInvoiceType =
  | 'balance'
  | 'promotion'
  | 'package'
  | 'publication'
  | 'refresh'
  | 'business';

export interface CreateWebInvoiceParams {
  userId: number;
  amount: number;
  type?: WebInvoiceType;
  promotionType?: string;
  packageType?: string;
  listingId?: number;
  channelListingId?: number;
  description?: string;
  lang?: 'uk' | 'ru';
}

export interface InvoiceResult {
  invoiceId: string;
  pageUrl: string;
  amount: number;
  currency: string;
  type: string;
}

export async function createMonobankInvoiceForUser(
  params: CreateWebInvoiceParams,
): Promise<InvoiceResult> {
  const {
    userId,
    amount,
    type = 'balance',
    promotionType,
    packageType,
    listingId,
    channelListingId,
    description,
    lang = 'uk',
  } = params;

  if (!MONOBANK_TOKEN) {
    throw new Error('Monobank token is not configured');
  }
  if (!userId || !amount || amount <= 0) {
    throw new Error('userId and amount (positive number) are required');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, telegramId: true },
  });
  if (!user) throw new Error('User not found');

  const amountInCents = Math.round(amount * 100);
  let reference: string;
  let destination: string;
  let itemName: string;

  switch (type) {
    case 'promotion':
      reference = `promo-${userId}-${listingId || 'none'}-${Date.now()}`;
      destination = description || 'Реклама оголошення';
      itemName = description || `Реклама: ${promotionType}`;
      break;
    case 'package':
      reference = `package-${userId}-${Date.now()}`;
      destination = description || 'Покупка пакету оголошень';
      itemName = description || `Пакет: ${packageType}`;
      break;
    case 'publication':
      reference = `publication-${userId}-${channelListingId || listingId || 'none'}-${Date.now()}`;
      destination = description || 'Публікація в канал';
      itemName = description || 'Тариф публікації';
      break;
    case 'refresh':
      reference = `refresh-${userId}-${channelListingId || listingId || 'none'}-${Date.now()}`;
      destination = description || 'Оновлення оголошення в каналі';
      itemName = description || 'Refresh 1.5€';
      break;
    case 'business':
      reference = `business-${userId}-${Date.now()}`;
      destination = description || 'TradeGround Business';
      itemName = description || 'Business';
      break;
    case 'balance':
    default:
      reference = `balance-${userId}-${Date.now()}`;
      destination = `Поповнення балансу на ${amount} EUR`;
      itemName = 'Поповнення балансу';
      break;
  }

  const invoiceData = {
    amount: amountInCents,
    ccy: 978,
    merchantPaymInfo: {
      reference,
      destination,
      comment: `${type} user ${userId}`,
      customerEmails: [] as string[],
      basketOrder: [
        {
          name: itemName,
          qty: 1,
          sum: amountInCents,
          total: amountInCents,
          icon: null,
          unit: 'шт.',
          code: reference,
        },
      ],
    },
    redirectUrl: `${SITE_URL.replace(/\/$/, '')}${
      lang === 'uk' ? '/uk' : ''
    }/payment/success?type=${encodeURIComponent(type)}&ref=${encodeURIComponent(reference)}`,
    webHookUrl: `${SITE_URL.replace(/\/$/, '')}/api/payments/webhook`,
    validity: 3600,
    paymentType: 'debit' as const,
    saveCardData: { saveCard: false },
  };

  const response = await fetch(`${MONOBANK_API_URL}/api/merchant/invoice/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Token': MONOBANK_TOKEN,
    },
    body: JSON.stringify(invoiceData),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create invoice: ${errorText}`);
  }

  const invoiceResponse = (await response.json()) as { invoiceId?: string; pageUrl?: string };
  const { invoiceId, pageUrl } = invoiceResponse;
  if (!invoiceId || !pageUrl) {
    throw new Error('Invalid response from Monobank API');
  }

  try {
    await prisma.payment.create({
      data: {
        userId,
        invoiceId,
        amount: amountInCents,
        amountEur: amount,
        currency: 'EUR',
        status: 'created',
        pageUrl,
        webhookData: JSON.stringify({ reference }),
      },
    });
  } catch (error: unknown) {
    const code =
      typeof error === 'object' && error && 'code' in error
        ? (error as { code?: string }).code
        : undefined;
    if (code !== 'P2002') throw error;
  }

  return { invoiceId, pageUrl, amount, currency: 'EUR', type };
}

export type MonobankInvoiceInfo = {
  invoiceId: string;
  status: string;
  amount?: number;
  reference?: string;
};

export async function getMonobankInvoice(invoiceId: string): Promise<MonobankInvoiceInfo | null> {
  if (!MONOBANK_TOKEN) return null;
  const response = await fetch(
    `${MONOBANK_API_URL}/api/merchant/invoice/status?invoiceId=${encodeURIComponent(invoiceId)}`,
    { headers: { 'X-Token': MONOBANK_TOKEN } },
  );
  if (!response.ok) return null;
  const data = (await response.json()) as {
    invoiceId?: string;
    status?: string;
    amount?: number;
    merchantPaymInfo?: { reference?: string };
    reference?: string;
  };
  if (!data.status) return null;
  return {
    invoiceId: data.invoiceId || invoiceId,
    status: data.status,
    amount: typeof data.amount === 'number' ? data.amount : undefined,
    reference: data.merchantPaymInfo?.reference || data.reference,
  };
}

export async function getMonobankInvoiceStatus(invoiceId: string): Promise<string | null> {
  const invoice = await getMonobankInvoice(invoiceId);
  return invoice?.status || null;
}

export function monobankUserError(error: unknown, lang: 'uk' | 'ru' = 'uk'): string {
  const msg = error instanceof Error ? error.message : '';
  if (/not configured/i.test(msg)) {
    return lang === 'ru'
      ? 'Платежный сервис не настроен'
      : 'Платіжний сервіс не налаштований';
  }
  if (/FORBIDDEN|Failed to create invoice/i.test(msg)) {
    return lang === 'ru'
      ? 'Не удалось создать оплату. Попробуйте позже или оплатите с баланса.'
      : 'Не вдалося створити оплату. Спробуйте пізніше або оплатіть з балансу.';
  }
  return msg || (lang === 'ru' ? 'Ошибка оплаты' : 'Помилка оплати');
}

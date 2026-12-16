import { prisma } from '@/lib/prisma';
import { sendEmail } from '@/lib/email';

export type AuthCodePurpose = 'email-verify' | 'password-reset';

const CODE_TTL_MS = 15 * 60 * 1000;

/** TradeGround UI tokens (globals.css). */
const TG = {
  name: 'TradeGround',
  header: '#1E201D',
  footer: '#1E201D',
  footerMuted: '#A3A3A3',
  footerLine: '#2A2A2A',
  lime: '#D8F0B6',
  limeHover: '#CCE8A3',
  olive: '#3D4A2E',
  ink: '#1E201D',
  muted: '#6B6B6B',
  surface: '#F2F2F2',
  border: '#E6E6E6',
  search: '#1F1F1F',
  white: '#FFFFFF',
};

/** Public asset host — never localhost in outbound mail. */
function assetBaseUrl(): string {
  const raw =
    process.env.EMAIL_ASSET_BASE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXTAUTH_URL ||
    'https://web.tradegrnd.com';
  const cleaned = raw.replace(/\/$/, '');
  if (/localhost|127\.0\.0\.1/i.test(cleaned)) {
    return 'https://web.tradegrnd.com';
  }
  return cleaned;
}

function siteUrl(): string {
  return assetBaseUrl();
}

function logoMarkUrl(): string {
  // PNG mark — reliable in email clients (SVG often blocked)
  return `${assetBaseUrl()}/images/mini-logo.png`;
}

function supportEmail(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@tradegrnd.com';
}

function instagramHref(): string {
  return process.env.NEXT_PUBLIC_INSTAGRAM_URL || 'https://www.instagram.com/tradeground';
}

function telegramHref(): string {
  const bot = process.env.NEXT_PUBLIC_BOT_USERNAME || 'TradeGroundBot';
  return process.env.NEXT_PUBLIC_BOT_URL || `https://t.me/${bot.replace(/^@/, '')}`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

function identifierFor(purpose: AuthCodePurpose, email: string): string {
  return `${purpose}:${normalizeAuthEmail(email)}`;
}

function generateSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function issueAuthCode(
  purpose: AuthCodePurpose,
  email: string,
): Promise<{ code: string; expires: Date }> {
  const normalized = normalizeAuthEmail(email);
  const id = identifierFor(purpose, normalized);

  await prisma.emailVerificationToken.deleteMany({ where: { identifier: id } });

  const code = generateSixDigitCode();
  const expires = new Date(Date.now() + CODE_TTL_MS);

  await prisma.emailVerificationToken.create({
    data: { identifier: id, token: code, expires },
  });

  return { code, expires };
}

export async function consumeAuthCode(
  purpose: AuthCodePurpose,
  email: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const normalized = normalizeAuthEmail(email);
  const trimmed = String(code || '').trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false, error: 'Введіть 6-значний код з листа' };
  }

  const id = identifierFor(purpose, normalized);
  const row = await prisma.emailVerificationToken.findFirst({
    where: { identifier: id, token: trimmed },
  });

  if (!row) return { ok: false, error: 'Невірний код підтвердження' };

  if (row.expires.getTime() < Date.now()) {
    await prisma.emailVerificationToken.deleteMany({ where: { identifier: id } });
    return { ok: false, error: 'Код прострочено. Запросіть новий' };
  }

  await prisma.emailVerificationToken.deleteMany({ where: { identifier: id } });
  return { ok: true };
}

/** TradeGround-styled auth code email (site chrome: header / lime CTA / dark footer). */
function codeEmailHtml(params: {
  title: string;
  intro: string;
  code: string;
  ctaLabel: string;
  ctaHref?: string;
  lang?: 'uk' | 'ru';
}): string {
  const uk = params.lang !== 'ru';
  const codeLabel = uk ? 'Код підтвердження' : 'Код подтверждения';
  const ttlNote = uk
    ? 'Код дійсний 15 хвилин. Якщо ви не запитували цей лист — просто проігноруйте його.'
    : 'Код действителен 15 минут. Если вы не запрашивали это письмо — просто проигнорируйте его.';
  const footerTag = uk
    ? 'Єдина екосистема товарів, послуг і можливостей для життя в Німеччині'
    : 'Единая экосистема товаров, услуг и возможностей для жизни в Германии';
  const openTg = uk ? 'Відкрити в Telegram' : 'Открыть в Telegram';
  const base = siteUrl();
  const mark = logoMarkUrl();
  const support = supportEmail();
  const ig = instagramHref();
  const tg = telegramHref();
  const title = escapeHtml(params.title);
  const intro = escapeHtml(params.intro);
  const ctaLabel = escapeHtml(params.ctaLabel);
  const digits = escapeHtml(params.code)
    .split('')
    .map(
      (d) =>
        `<td style="padding:0 3px;"><span style="display:inline-block;min-width:36px;height:44px;line-height:44px;text-align:center;border-radius:9999px;background:${TG.lime};color:${TG.ink};font-size:20px;font-weight:700;font-family:'Montserrat',Arial,sans-serif;">${d}</span></td>`,
    )
    .join('');

  const brandLockup = `
    <a href="${escapeHtml(base)}" target="_blank" rel="noopener" style="text-decoration:none;display:inline-block;">
      <img src="${escapeHtml(mark)}" alt="" width="36" height="36" style="display:inline-block;vertical-align:middle;border:0;border-radius:10px;" />
      <span style="display:inline-block;vertical-align:middle;margin-left:10px;font-size:14px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${TG.lime};font-family:'Montserrat',Arial,sans-serif;">${TG.name}</span>
    </a>`;

  return `<!DOCTYPE html>
<html lang="${uk ? 'uk' : 'ru'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — ${TG.name}</title>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;padding:0;background:${TG.white};font-family:'Montserrat',Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${TG.white};">
    <tr>
      <td align="center" style="padding:0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;">

          <!-- Header bar (SiteHeader) -->
          <tr>
            <td style="background:${TG.header};padding:20px 24px;text-align:center;">
              ${brandLockup}
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px 24px 8px;background:${TG.white};">
              <p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${TG.olive};">
                ${TG.name}
              </p>
              <h1 style="margin:0 0 12px;font-size:26px;font-weight:700;line-height:1.25;letter-spacing:-0.02em;color:${TG.ink};">
                ${title}
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.55;color:${TG.muted};">
                ${intro}
              </p>
            </td>
          </tr>

          <!-- Code block (search chip + lime pills) -->
          <tr>
            <td style="padding:20px 24px 8px;background:${TG.white};">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${TG.search};border-radius:22px;overflow:hidden;">
                <tr>
                  <td style="padding:22px 18px;text-align:center;">
                    <p style="margin:0 0 14px;font-size:11px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${TG.lime};">
                      ${codeLabel}
                    </p>
                    <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto;">
                      <tr>${digits}</tr>
                    </table>
                  </td>
                </tr>
              </table>
              <p style="margin:14px 0 0;font-size:13px;line-height:1.5;color:${TG.muted};">
                ${ttlNote}
              </p>
            </td>
          </tr>

          <!-- Lime CTA (tg-btn-lime) -->
          <tr>
            <td style="padding:20px 24px 36px;background:${TG.white};text-align:center;">
              <a href="${escapeHtml(params.ctaHref || `${base}/login`)}" target="_blank" rel="noopener"
                 style="display:inline-block;padding:12px 22px;border-radius:9999px;background:${TG.lime};color:${TG.ink};font-size:13px;font-weight:600;text-decoration:none;font-family:'Montserrat',Arial,sans-serif;">
                ${ctaLabel}
              </a>
            </td>
          </tr>

          <!-- Footer (SiteFooter dark block) -->
          <tr>
            <td style="background:${TG.footer};border-radius:22px 22px 0 0;padding:28px 24px 22px;text-align:center;">
              ${brandLockup}
              <p style="margin:12px auto 0;max-width:360px;font-size:13px;line-height:1.45;color:${TG.white};">
                ${footerTag}
              </p>
              <p style="margin:16px 0 0;">
                <a href="${escapeHtml(base)}" target="_blank" rel="noopener"
                   style="display:inline-block;padding:8px 16px;border-radius:9999px;background:${TG.white};color:${TG.ink};font-size:12px;font-weight:600;text-decoration:none;">
                  ${uk ? 'На сайт' : 'На сайт'}
                </a>
              </p>
              <p style="margin:18px 0 0;">
                <a href="${escapeHtml(ig)}" style="display:inline-block;margin:0 6px;color:${TG.footerMuted};font-size:12px;text-decoration:none;">Instagram</a>
                <a href="${escapeHtml(tg)}" style="display:inline-block;margin:0 6px;color:${TG.footerMuted};font-size:12px;text-decoration:none;">${openTg}</a>
                <a href="mailto:${escapeHtml(support)}" style="display:inline-block;margin:0 6px;color:${TG.footerMuted};font-size:12px;text-decoration:none;">${escapeHtml(support)}</a>
              </p>
              <p style="margin:16px 0 0;padding-top:14px;border-top:1px solid ${TG.footerLine};font-size:11px;color:${TG.footerMuted};">
                © ${new Date().getFullYear()} «Tradeground»
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendVerificationCodeEmail(email: string, code: string) {
  return sendEmail({
    to: email,
    subject: `${TG.name}: код підтвердження`,
    text: `Ваш код підтвердження TradeGround: ${code}\n\nКод дійсний 15 хвилин.\n\n${siteUrl()}/login`,
    html: codeEmailHtml({
      title: 'Підтвердження email',
      intro: 'Щоб завершити реєстрацію в TradeGround, введіть цей код на сайті.',
      code,
      ctaLabel: 'Відкрити TradeGround',
      lang: 'uk',
    }),
  });
}

export async function sendPasswordResetCodeEmail(email: string, code: string) {
  return sendEmail({
    to: email,
    subject: `${TG.name}: скидання пароля`,
    text: `Ваш код для скидання пароля TradeGround: ${code}\n\nКод дійсний 15 хвилин.\n\n${siteUrl()}/forgot-password`,
    html: codeEmailHtml({
      title: 'Скидання пароля',
      intro: 'Введіть цей код на сторінці скидання пароля, щоб встановити новий.',
      code,
      ctaLabel: 'Скинути пароль',
      ctaHref: `${siteUrl()}/forgot-password`,
      lang: 'uk',
    }),
  });
}

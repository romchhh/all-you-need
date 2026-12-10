/**
 * Resend email — same credentials / pattern as 13pm-site.
 * Env: RESEND_API_KEY, EMAIL_FROM (verified domain: plywoodpresent.com.ua)
 */
import { Resend } from 'resend';

const fromEmail =
  process.env.EMAIL_FROM || 'TradeGround <info@plywoodpresent.com.ua>';

export type SendEmailOptions = {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
};

export async function sendEmail(
  options: SendEmailOptions,
): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('[email] RESEND_API_KEY is not set');
    return { success: false, error: 'Email не налаштовано: відсутній RESEND_API_KEY' };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const to = (Array.isArray(options.to) ? options.to : [options.to]).filter(
    (e) => typeof e === 'string' && e.includes('@'),
  );
  if (to.length === 0) return { success: false, error: 'Немає валідних email-адрес' };

  try {
    const { error } = await resend.emails.send({
      from: fromEmail,
      to,
      subject: options.subject,
      text: options.text ?? '',
      html: options.html,
    });
    if (error) {
      console.error('[email] Resend error:', error);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Невідома помилка';
    console.error('[email] Send failed:', err);
    return { success: false, error: message };
  }
}

import { redirect } from 'next/navigation';

/**
 * Єдина адмінка — Mini App `/admin` (бот + веб + маркетплейс з самого початку).
 * Веб більше не тримає окрему панель.
 */
export default async function WebAdminRedirect({
  params,
}: {
  params?: Promise<{ slug?: string[] }> | { slug?: string[] };
}) {
  const p = params instanceof Promise ? await params : params;
  const slug = (p?.slug || []).join('/');
  const base = (
    process.env.NEXT_PUBLIC_WEBAPP_URL ||
    process.env.WEBAPP_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '');

  const path = slug ? `/admin/${slug}` : '/admin';
  redirect(`${base}${path}`);
}

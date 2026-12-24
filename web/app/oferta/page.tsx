import { redirect } from 'next/navigation';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

export default async function OfertaAliasPage() {
  const lang = await getRequestLang();
  redirect(withLang('/terms', lang));
}

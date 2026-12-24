import { redirect } from 'next/navigation';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

export default async function FaqAliasPage() {
  const lang = await getRequestLang();
  redirect(withLang('/help', lang));
}

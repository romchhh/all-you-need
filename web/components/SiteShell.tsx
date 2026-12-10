import { auth } from '@/auth';
import { SiteChrome } from '@/components/SiteChrome';
import { getRequestLang } from '@/lib/request-lang';

/** Server shell used once from root layout — one header/footer for the whole site. */
export async function SiteShell({ children }: { children: React.ReactNode }) {
  const [session, lang] = await Promise.all([auth(), getRequestLang()]);

  return (
    <SiteChrome lang={lang} signedIn={!!session?.user} email={session?.user?.email}>
      {children}
    </SiteChrome>
  );
}

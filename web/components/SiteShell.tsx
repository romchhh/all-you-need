import { auth } from '@/auth';
import { SiteChrome } from '@/components/SiteChrome';
import { getRequestLang } from '@/lib/request-lang';
import { getRequestHeaderCity } from '@/lib/request-city';

/** Server shell used once from root layout — one header/footer for the whole site. */
export async function SiteShell({ children }: { children: React.ReactNode }) {
  const [session, lang, city] = await Promise.all([
    auth(),
    getRequestLang(),
    getRequestHeaderCity(),
  ]);

  return (
    <SiteChrome
      lang={lang}
      signedIn={!!session?.user}
      email={session?.user?.email}
      initialCity={city}
    >
      {children}
    </SiteChrome>
  );
}

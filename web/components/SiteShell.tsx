import { auth } from '@/auth';
import { SiteChrome } from '@/components/SiteChrome';

/** Server shell used once from root layout — one header/footer for the whole site. */
export async function SiteShell({ children }: { children: React.ReactNode }) {
  const session = await auth();

  return (
    <SiteChrome signedIn={!!session?.user} email={session?.user?.email}>
      {children}
    </SiteChrome>
  );
}

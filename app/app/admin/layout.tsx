'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import AdminSidebar from '@/components/admin/AdminSidebar';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('admin-root');
    document.body.classList.add('admin-panel');
    return () => {
      document.documentElement.classList.remove('admin-root');
      document.body.classList.remove('admin-panel');
    };
  }, []);

  useEffect(() => {
    if (pathname === '/admin/login') {
      setIsAuthenticated(false);
      return;
    }

    fetch('/api/admin/auth/check')
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated) {
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
          router.push('/admin/login');
        }
      })
      .catch(() => {
        setIsAuthenticated(false);
        router.push('/admin/login');
      });
  }, [pathname, router]);

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (isAuthenticated === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] text-[#1A1A1A]">
        <p className="text-sm text-[#787774]">Завантаження…</p>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="admin-shell bg-[#F7F6F3] text-[#1A1A1A]">
      <Suspense fallback={null}>
        <AdminSidebar />
      </Suspense>
      <main className="admin-main pt-14 lg:pt-0">
        <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}

'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuthStore } from '@/lib/store';

/** Protects customer-only pages (장바구니·주문·리뷰·문의·프로필): guests → /login?next=... */
export default function RequireUser({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);
  const isCustomer = !!user && user.role === 'USER';

  useEffect(() => {
    if (!authReady) return;
    if (!isCustomer) {
      const next = pathname + (typeof window !== 'undefined' ? window.location.search : '');
      router.replace('/login?next=' + encodeURIComponent(next));
    }
  }, [authReady, isCustomer, pathname, router]);

  if (!authReady || !isCustomer) {
    return <div className="boot-loading">로그인 확인 중...</div>;
  }
  return <>{children}</>;
}

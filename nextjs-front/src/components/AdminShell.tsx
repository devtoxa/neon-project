'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ADMIN_MENUS } from '@/lib/config';
import { useAuthStore } from '@/lib/store';

const logoutStyle: React.CSSProperties = {
  fontSize: 12,
  padding: '3px 8px',
  border: '1px solid #111',
  background: '#fff',
  color: '#111',
  cursor: 'pointer',
};

/**
 * Admin layout + guard. Guests → /login?next=..., customer sessions → /user/home (customers can't enter admin pages).
 */
export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);
  const logout = useAuthStore((s) => s.logout);

  const isAdmin = !!user && (user.role === 'OWNER' || user.role === 'STAFF');

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      const next = pathname + (typeof window !== 'undefined' ? window.location.search : '');
      router.replace('/login?next=' + encodeURIComponent(next));
    } else if (!isAdmin) {
      router.replace('/user/home');
    }
  }, [authReady, user, isAdmin, pathname, router]);

  useEffect(() => {
    document.body.classList.remove('user');
    document.body.classList.add('admin');
    return () => {
      document.body.classList.remove('admin');
    };
  }, []);

  if (!authReady || !isAdmin) {
    return <div className="boot-loading">확인 중...</div>;
  }

  const active =
    ADMIN_MENUS.find((m) => pathname === m.match || pathname.startsWith(m.match + '/')) || ADMIN_MENUS[0];

  const doLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <>
      <header>
        <Link href="/admin/home" className="brand-link">
          [ NEON ]
        </Link>
        <span id="who" style={{ marginLeft: 'auto' }}>
          {user!.username}
        </span>
        <button id="logoutBtn" onClick={doLogout} style={logoutStyle}>
          로그아웃
        </button>
      </header>
      <div className="wrap">
        <nav>
          {ADMIN_MENUS.map((m) => (
            <Link key={m.href} href={m.href} className={'item flat' + (m === active ? ' on' : '')}>
              {m.label}
              <small>{m.caption}</small>
            </Link>
          ))}
        </nav>
        <main>{children}</main>
      </div>
    </>
  );
}

'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { get } from '@/lib/api';
import { ADMIN_MENUS } from '@/lib/config';
import { useAdminFlagsStore, useAuthStore } from '@/lib/store';
import type { SettingsDto } from '@/lib/types';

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
 * When 자동발주 is ON in 설정, the 발주 menu is grayed out and cannot be opened.
 */
export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);
  const logout = useAuthStore((s) => s.logout);
  const autoOrderEnabled = useAdminFlagsStore((s) => s.autoOrderEnabled);
  const setFlags = useAdminFlagsStore((s) => s.setFlags);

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

  // Load admin ON/OFF flags (자동발주·발주 추천) once per admin session so the sidebar can lock 발주.
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    let alive = true;
    get<SettingsDto>('/admin/settings')
      .then((s) => {
        if (alive) setFlags({ autoOrderEnabled: s.autoOrderEnabled, forecastEnabled: s.forecastEnabled });
      })
      .catch(() => {
        // sidebar stays unlocked; pages surface their own errors
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin, setFlags]);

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
    setFlags({ autoOrderEnabled: null, forecastEnabled: null });
    await logout();
    router.push('/login');
  };

  const autoOrderLocked = autoOrderEnabled === true;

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
          {ADMIN_MENUS.map((m) => {
            // 자동발주가 켜져 있으면 발주 탭은 회색 처리하고 클릭해도 이동하지 않는다.
            if (m.href === '/admin/orders' && autoOrderLocked) {
              return (
                <span
                  key={m.href}
                  className="item flat disabled"
                  aria-disabled="true"
                  title="자동발주가 켜져 있어 발주 탭을 사용할 수 없어요"
                >
                  {m.label}
                  <small>자동발주 사용 중 · 설정에서 끄면 사용 가능</small>
                </span>
              );
            }
            return (
              <Link key={m.href} href={m.href} className={'item flat' + (m === active ? ' on' : '')}>
                {m.label}
                <small>{m.caption}</small>
              </Link>
            );
          })}
        </nav>
        <main>{children}</main>
      </div>
    </>
  );
}

'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { assetUrl } from '@/lib/config';
import { cartQty, useAuthStore, useCartStore, useUiStore } from '@/lib/store';
import Chatbot from './Chatbot';
import SiteFooter from './SiteFooter';

const TABS = [
  { label: '전기', href: '/user/electrical' },
  { label: '조명', href: '/user/lighting' },
  { label: '철물', href: '/user/hardware' },
];

const iconBtnStyle: React.CSSProperties = {
  fontSize: 12,
  padding: '3px 8px',
  border: '1px solid #111',
  background: '#fff',
  color: '#111',
  cursor: 'pointer',
};

/** User-mode header/footer (logo + 전기/조명/철물 tabs + search + customer icons, guest login/signup). */
export default function UserShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);
  const logout = useAuthStore((s) => s.logout);
  const items = useCartStore((s) => s.items);
  const toggleChat = useUiStore((s) => s.toggleChat);
  const chatUnread = useUiStore((s) => s.chatUnread);

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');

  // Only customers use the customer header; an admin session browsing /user/* is treated as a guest.
  const isCustomer = authReady && !!user && user.role === 'USER';
  const totalQty = cartQty(items);

  useEffect(() => {
    document.body.classList.add('user');
    document.body.classList.remove('admin');
    return () => {
      document.body.classList.remove('user');
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/user/search') {
      setSearchQ(new URLSearchParams(window.location.search).get('q') || '');
    }
  }, [pathname]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const target = e.target as Element | null;
      // Ignore clicks on the profile icon / menu itself, otherwise the document listener
      // immediately closes the menu that the icon's onClick just opened.
      if (target && (target.closest('#profileMenu') || target.closest('.profile-ic'))) return;
      setMenuOpen(false);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQ.trim();
    router.push('/user/search' + (q ? `?q=${encodeURIComponent(q)}` : ''));
  };

  const goLogin = () => {
    const next = pathname.startsWith('/user/') ? pathname : '';
    router.push('/login' + (next ? `?next=${encodeURIComponent(next)}` : ''));
  };

  const doLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <>
      <header>
        <Link href="/user/home" className="brand-link">
          [ NEON ]
        </Link>
        <div id="hdrTabs" className="hdr-tabs" style={{ display: 'flex' }}>
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className={pathname.startsWith(t.href) ? 'on' : ''}>
              {t.label}
            </Link>
          ))}
        </div>
        <form id="hdrSearch" onSubmit={submitSearch}>
          <input
            id="hdrQ"
            placeholder="상품 검색"
            aria-label="상품 검색"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          <button type="submit">검색</button>
        </form>

        {isCustomer ? (
          <>
            <span id="chatIcon" className="chat-ico hdr-ic" title="챗봇" onClick={toggleChat}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21a2 2 0 0 0 4 0" />
              </svg>
              <span id="chatCount" className="chat-badge" style={{ display: chatUnread > 0 ? '' : 'none' }}>
                {chatUnread}
              </span>
            </span>
            <span id="cartIcon" className="hdr-ic" title="장바구니" onClick={() => router.push('/user/cart')}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="9" cy="20" r="1.5" />
                <circle cx="18" cy="20" r="1.5" />
                <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.8a1 1 0 0 0 1-.8L21 7H6" />
              </svg>
              {totalQty > 0 ? (
                <span
                  id="cartBadge"
                  style={{
                    position: 'absolute',
                    top: -1,
                    right: -3,
                    background: '#e81123',
                    color: '#fff',
                    borderRadius: 999,
                    fontSize: 9,
                    minWidth: 14,
                    height: 14,
                    textAlign: 'center',
                    lineHeight: '14px',
                    padding: '0 3px',
                    boxShadow: '0 0 0 1px #fff',
                  }}
                >
                  {totalQty}
                </span>
              ) : null}
            </span>
            <span
              className="hdr-ic profile-ic"
              title="회원정보"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((v) => !v);
              }}
            >
              {user!.profileImageUrl ? (
                // When the member has a profile photo, show the photo instead of the person icon.
                <img
                  className="profile-avatar"
                  src={assetUrl(user!.profileImageUrl)}
                  alt="프로필 사진"
                />
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7v1H4v-1z" />
                </svg>
              )}
            </span>
            <span id="who">{user!.username}</span>
            <button id="logoutBtn" onClick={doLogout} style={iconBtnStyle}>
              로그아웃
            </button>
          </>
        ) : null}

        {authReady && !isCustomer ? (
          <>
            <button id="loginBtn" onClick={goLogin} style={{ ...iconBtnStyle, marginLeft: 0 }}>
              로그인
            </button>
            <button
              id="signupBtn"
              onClick={() => router.push('/signup')}
              style={{ ...iconBtnStyle, background: '#111', color: '#fff' }}
            >
              회원가입
            </button>
          </>
        ) : null}

        <div
          id="profileMenu"
          className={'profile-menu' + (menuOpen && isCustomer ? ' open' : '')}
          onClick={(e) => e.stopPropagation()}
        >
          <button type="button" onClick={() => router.push('/user/orders')}>
            주문 기록
          </button>
          <button type="button" onClick={() => router.push('/user/reviews')}>
            내 리뷰
          </button>
          <button type="button" onClick={() => router.push('/user/inquiries')}>
            문의
          </button>
          <button type="button" onClick={() => router.push('/user/profile')}>
            회원정보
          </button>
          <hr />
          <button type="button" onClick={doLogout}>
            로그아웃
          </button>
        </div>
      </header>

      <div className="wrap">
        <main>
          {children}
          <SiteFooter />
        </main>
      </div>

      {isCustomer ? <Chatbot /> : null}
    </>
  );
}

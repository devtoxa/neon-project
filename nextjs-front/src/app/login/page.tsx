'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useAuthStore } from '@/lib/store';

function safeNext(raw: string | null): string {
  if (!raw) return '';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '';
  if (!/^\/[A-Za-z0-9_\-/]+(\?[^#]*)?$/.test(raw)) return '';
  return raw;
}

function LoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get('next'));
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);
  const login = useAuthStore((s) => s.login);

  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Already logged in: go straight to the right area.
  useEffect(() => {
    if (!authReady || !user) return;
    if (user.role === 'OWNER' || user.role === 'STAFF') {
      router.replace('/admin/home');
    } else {
      router.replace(next && !next.startsWith('/admin') ? next : '/user/home');
    }
  }, [authReady, user, next, router]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const username = id.trim().toLowerCase();
    if (!username) {
      setMsg('아이디를 입력하세요');
      return;
    }
    if (!pw) {
      setMsg('비밀번호를 입력하세요');
      return;
    }
    setLoading(true);
    setMsg('');
    try {
      const logged = await login(username, pw);
      setPw('');
      if (logged.role === 'OWNER' || logged.role === 'STAFF') {
        router.replace('/admin/home');
      } else {
        router.replace(next && !next.startsWith('/admin') ? next : '/user/home');
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : '로그인하지 못했어요');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-box">
        <div className="login-head">
          <h2>로그인</h2>
          <Link
            href="/user/home"
            className="ghost act small"
            style={{ border: '1px solid #111', padding: '3px 7px', borderRadius: 4, textDecoration: 'none' }}
          >
            ← 돌아가기
          </Link>
        </div>
        <p className="login-sub">NEON 회원으로 로그인해 주세요.</p>
        <form onSubmit={submit}>
          <div className="formgrid" style={{ gridTemplateColumns: '80px 1fr', maxWidth: 'none' }}>
            <span>아이디</span>
            <input
              id="liId"
              placeholder="아이디"
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setMsg('');
              }}
            />
            <span>비밀번호</span>
            <input
              id="liPw"
              type="password"
              placeholder="비밀번호"
              value={pw}
              onChange={(e) => {
                setPw(e.target.value);
                setMsg('');
              }}
            />
          </div>
          <p className="login-actions">
            <button className="act" type="submit" disabled={loading}>
              로그인
            </button>
            <Link
              href="/signup"
              className="ghost act"
              style={{ border: '1px solid #111', padding: '6px 10px', borderRadius: 4, textDecoration: 'none' }}
            >
              회원가입
            </Link>
            <span id="liMsg" className="inline-err">
              {msg}
            </span>
          </p>
        </form>
        <p className="hint">
          관리자 계정: admin / admin · 사용자 계정: user01 / user01, user02 / user02, user03 / user03
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="boot-loading">로딩 중...</div>}>
      <LoginInner />
    </Suspense>
  );
}

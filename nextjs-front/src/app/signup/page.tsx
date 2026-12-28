'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import PolicyModal from '@/components/PolicyModal';
import { get } from '@/lib/api';
import { formatPhoneInput } from '@/lib/format';
import type { PolicyKey } from '@/lib/policies';
import { useAuthStore } from '@/lib/store';
import type { AvailabilityResponse } from '@/lib/types';

const ID_RE = /^[a-z][a-z0-9_]{3,15}$/;
const NAME_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;
const PW_RE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;
const PHONE_RE = /^01[016789]-\d{3,4}-\d{4}$/;

type FieldKey = 'suId' | 'suName' | 'suPw' | 'suPw2' | 'suPhone' | 'suAddr';

export default function SignupPage() {
  const router = useRouter();
  const signup = useAuthStore((s) => s.signup);

  const [f, setF] = useState<Record<FieldKey, string>>({
    suId: '',
    suName: '',
    suPw: '',
    suPw2: '',
    suPhone: '',
    suAddr: '',
  });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [agree, setAgree] = useState({ terms: false, collect: false, privacy: false, market: false });
  const [msg, setMsg] = useState('');
  const [policy, setPolicy] = useState<PolicyKey | null>(null);
  const [loading, setLoading] = useState(false);

  const setField = (key: FieldKey, value: string) => {
    setF((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
    setMsg('');
  };

  const localError = (key: FieldKey): string => {
    const v = f[key].trim();
    if (key === 'suId') {
      if (!v) return '아이디를 입력하세요';
      if (!ID_RE.test(v)) return '영문 소문자로 시작하는 4~16자 영문·숫자·_만 사용할 수 있어요';
      if (v === 'admin') return 'admin은 사용할 수 없는 아이디예요';
      return '';
    }
    if (key === 'suName') {
      if (!v) return '닉네임을 입력하세요';
      if (!NAME_RE.test(v)) return '2~10자 한글·영문·숫자만 사용할 수 있어요 (공백 불가)';
      return '';
    }
    if (key === 'suPw') {
      const pw = f.suPw;
      if (!pw) return '비밀번호를 입력하세요';
      if (/\s/.test(pw)) return '비밀번호에는 공백을 사용할 수 없어요';
      if (!PW_RE.test(pw)) return '8~20자 영문·숫자·특수문자를 모두 포함하세요';
      return '';
    }
    if (key === 'suPw2') {
      if (!f.suPw2) return '비밀번호를 한 번 더 입력하세요';
      if (f.suPw !== f.suPw2) return '비밀번호가 일치하지 않아요';
      return '';
    }
    if (key === 'suPhone') {
      if (!v) return '연락처를 입력하세요';
      if (!PHONE_RE.test(v)) return '010-1234-5678 형식으로 정확히 입력하세요';
      return '';
    }
    if (key === 'suAddr') {
      if (!v) return '주소를 입력하세요';
      if (v.length < 5) return '도로명·건물명을 포함해 5자 이상 입력하세요';
      return '';
    }
    return '';
  };

  const validateField = (key: FieldKey) => {
    const m = localError(key);
    setErrors((prev) => ({ ...prev, [key]: m }));
    return !m;
  };

  // On blur: format check first, then ask the server whether id/nickname is already taken.
  const onBlurCheck = async (key: FieldKey) => {
    if (!validateField(key)) return;
    try {
      if (key === 'suId') {
        const res = await get<AvailabilityResponse>(`/auth/check-username?value=${encodeURIComponent(f.suId.trim())}`);
        if (!res.available) setErrors((p) => ({ ...p, suId: res.message }));
      } else if (key === 'suName') {
        const res = await get<AvailabilityResponse>(`/auth/check-nickname?value=${encodeURIComponent(f.suName.trim())}`);
        if (!res.available) setErrors((p) => ({ ...p, suName: res.message }));
      }
    } catch {
      // availability check is best-effort; final validation happens on submit
    }
  };

  const allChecked = agree.terms && agree.collect && agree.privacy && agree.market;
  const toggleAll = (on: boolean) => setAgree({ terms: on, collect: on, privacy: on, market: on });
  const toggleOne = (k: keyof typeof agree, on: boolean) => setAgree((p) => ({ ...p, [k]: on }));

  const submit = async () => {
    const keys: FieldKey[] = ['suId', 'suName', 'suPw', 'suPw2', 'suPhone', 'suAddr'];
    let first: FieldKey | null = null;
    const nextErrors: Partial<Record<FieldKey, string>> = {};
    for (const key of keys) {
      const m = localError(key);
      if (m) {
        nextErrors[key] = m;
        if (!first) first = key;
      }
    }
    setErrors(nextErrors);
    if (first) {
      setMsg('입력 항목을 확인해 주세요');
      document.getElementById(first)?.focus();
      return;
    }
    if (!(agree.terms && agree.collect && agree.privacy)) {
      setMsg('필수 동의 항목을 모두 체크해 주세요');
      return;
    }
    setLoading(true);
    setMsg('');
    try {
      await signup({
        username: f.suId.trim(),
        nickname: f.suName.trim(),
        password: f.suPw,
        passwordConfirm: f.suPw2,
        phone: f.suPhone.trim(),
        address: f.suAddr.trim(),
        agreeTerms: agree.terms,
        agreeCollect: agree.collect,
        agreePrivacy: agree.privacy,
        marketing: agree.market,
      });
      router.replace('/user/home');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : '회원가입하지 못했어요');
    } finally {
      setLoading(false);
    }
  };

  const err = (key: FieldKey) => <div className="field-err">{errors[key] || ''}</div>;

  return (
    <div className="login-shell">
      <div className="signup-box">
        <div className="login-head">
          <h2>회원가입</h2>
          <Link
            href="/login"
            className="ghost act small"
            style={{ border: '1px solid #111', padding: '3px 7px', borderRadius: 4, textDecoration: 'none' }}
          >
            ← 돌아가기
          </Link>
        </div>
        <p className="login-sub">NEON 회원이 되어 추천 상품, 주문, 할인 혜택을 이용해 보세요.</p>

        <div>
          <div className="signup-row">
            <label htmlFor="suId">아이디</label>
            <div>
              <input
                id="suId"
                placeholder="영문 소문자로 시작, 4~16자 영문·숫자·_"
                value={f.suId}
                onChange={(e) => setField('suId', e.target.value)}
                onBlur={() => void onBlurCheck('suId')}
              />
              {err('suId')}
            </div>
          </div>
          <div className="signup-row">
            <label htmlFor="suName">닉네임</label>
            <div>
              <input
                id="suName"
                placeholder="2~10자 한글·영문·숫자"
                value={f.suName}
                onChange={(e) => setField('suName', e.target.value)}
                onBlur={() => void onBlurCheck('suName')}
              />
              {err('suName')}
            </div>
          </div>
          <div className="signup-row">
            <label htmlFor="suPw">비밀번호</label>
            <div>
              <input
                id="suPw"
                type="password"
                placeholder="8~20자 영문·숫자·특수문자 포함"
                value={f.suPw}
                onChange={(e) => setField('suPw', e.target.value)}
                onBlur={() => validateField('suPw')}
              />
              {err('suPw')}
            </div>
          </div>
          <div className="signup-row">
            <label htmlFor="suPw2">비밀번호 확인</label>
            <div>
              <input
                id="suPw2"
                type="password"
                placeholder="비밀번호를 다시 입력하세요"
                value={f.suPw2}
                onChange={(e) => setField('suPw2', e.target.value)}
                onBlur={() => validateField('suPw2')}
              />
              {err('suPw2')}
            </div>
          </div>
          <div className="signup-row">
            <label htmlFor="suPhone">연락처</label>
            <div>
              <input
                id="suPhone"
                placeholder="010-1234-5678"
                value={f.suPhone}
                onChange={(e) => setField('suPhone', formatPhoneInput(e.target.value))}
                onBlur={() => validateField('suPhone')}
              />
              {err('suPhone')}
            </div>
          </div>
          <div className="signup-row">
            <label htmlFor="suAddr">주소</label>
            <div>
              <input
                id="suAddr"
                placeholder="도로명·건물명 포함 5자 이상"
                value={f.suAddr}
                onChange={(e) => setField('suAddr', e.target.value)}
                onBlur={() => validateField('suAddr')}
              />
              {err('suAddr')}
            </div>
          </div>
        </div>

        <div className="box" style={{ marginTop: 14, padding: '12px 14px' }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8, fontWeight: 'bold' }}>
            <input type="checkbox" id="agAll" checked={allChecked} onChange={(e) => toggleAll(e.target.checked)} />
            전체 동의하기
          </label>
          <div style={{ borderTop: '1px solid #eee', paddingTop: 8 }}>
            <div className="agree-row">
              <label>
                <input
                  type="checkbox"
                  className="agReq"
                  id="agTerms"
                  checked={agree.terms}
                  onChange={(e) => toggleOne('terms', e.target.checked)}
                />
                [필수] 회원가입 이용약관 동의
              </label>
              <button type="button" className="ghost act small" onClick={() => setPolicy('terms')}>
                내용 보기
              </button>
            </div>
            <div className="agree-row">
              <label>
                <input
                  type="checkbox"
                  className="agReq"
                  id="agCollect"
                  checked={agree.collect}
                  onChange={(e) => toggleOne('collect', e.target.checked)}
                />
                [필수] 개인정보 수집·이용 동의
              </label>
              <button type="button" className="ghost act small" onClick={() => setPolicy('collect')}>
                내용 보기
              </button>
            </div>
            <div className="agree-row">
              <label>
                <input
                  type="checkbox"
                  className="agReq"
                  id="agPrivacy"
                  checked={agree.privacy}
                  onChange={(e) => toggleOne('privacy', e.target.checked)}
                />
                [필수] 고객정보처리방침 확인
              </label>
              <button type="button" className="ghost act small" onClick={() => setPolicy('privacy')}>
                내용 보기
              </button>
            </div>
            <div className="agree-row">
              <label>
                <input
                  type="checkbox"
                  className="agOpt"
                  id="agMarket"
                  checked={agree.market}
                  onChange={(e) => toggleOne('market', e.target.checked)}
                />
                [선택] 마케팅 알림 수신 동의
              </label>
              <button type="button" className="ghost act small" onClick={() => setPolicy('market')}>
                내용 보기
              </button>
            </div>
          </div>
        </div>

        <p className="signup-foot">
          <button type="button" className="act" onClick={() => void submit()} disabled={loading}>
            가입하기
          </button>
          <span id="suMsg" className="inline-err">
            {msg}
          </span>
        </p>
        <p className="hint">본 화면은 데모용 사이트이며 실제 개인정보는 로컬 개발 환경에만 저장됩니다.</p>
      </div>
      <PolicyModal policyKey={policy} onClose={() => setPolicy(null)} />
    </div>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import PageHead from '@/components/PageHead';
import RequireUser from '@/components/RequireUser';
import { api, errMsg, get, patch, put } from '@/lib/api';
import { assetUrl } from '@/lib/config';
import { toast, useAuthStore } from '@/lib/store';
import type { UserDto } from '@/lib/types';

function ProfileInner() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const logout = useAuthStore((s) => s.logout);

  const [profile, setProfile] = useState<UserDto | null>(user);
  const [nickname, setNickname] = useState(user?.nickname || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [pwCur, setPwCur] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwNew2, setPwNew2] = useState('');
  const [pwMsg, setPwMsg] = useState<{ text: string; ok: boolean }>({ text: '', ok: false });

  const load = useCallback(async () => {
    try {
      const me = await get<UserDto>('/auth/me');
      setProfile(me);
      setNickname(me.nickname);
      setPhone(me.phone || '');
      setAddress(me.address || '');
      updateUser(me);
    } catch (e) {
      setPwMsg({ text: errMsg(e), ok: false });
    }
  }, [updateUser]);

  useEffect(() => {
    void load();
  }, [load]);

  // Uploads immediately, stores the photo URL on the member, and refreshes the header icon/photo.
  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('이미지 파일만 업로드할 수 있어요');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('이미지는 5MB 이하만 업로드할 수 있어요');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const updated = await api<UserDto>('/users/me/photo', { method: 'POST', formData: fd });
      setProfile(updated);
      updateUser(updated);
      toast('프로필 사진을 변경했어요');
    } catch (err) {
      toast(errMsg(err));
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async () => {
    if (!window.confirm('프로필 사진을 삭제할까요?')) return;
    setUploading(true);
    try {
      const updated = await api<UserDto>('/users/me/photo', { method: 'DELETE' });
      setProfile(updated);
      updateUser(updated);
      toast('프로필 사진을 삭제했어요');
    } catch (err) {
      toast(errMsg(err));
    } finally {
      setUploading(false);
    }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const updated = await patch<UserDto>('/users/me', {
        nickname: nickname.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });
      setProfile(updated);
      updateUser(updated);
      setNickname(updated.nickname);
      setPhone(updated.phone || '');
      setAddress(updated.address || '');
      setPwMsg({ text: '', ok: false });
      toast('저장했어요');
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    const fail = (text: string) => setPwMsg({ text, ok: false });
    if (!pwCur) return fail('현재 비밀번호를 입력하세요');
    if (!pwNew) return fail('새 비밀번호를 입력하세요');
    if (/\s/.test(pwNew) || !/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/.test(pwNew)) {
      return fail('새 비밀번호는 8~20자 영문·숫자·특수문자를 모두 포함하고 공백이 없어야 해요');
    }
    if (pwNew !== pwNew2) return fail('새 비밀번호 확인이 일치하지 않아요');
    if (pwNew === pwCur) return fail('현재 비밀번호와 다른 비밀번호를 입력하세요');
    try {
      await put<void>('/users/me/password', {
        currentPassword: pwCur,
        newPassword: pwNew,
        newPasswordConfirm: pwNew2,
      });
      setPwCur('');
      setPwNew('');
      setPwNew2('');
      setPwMsg({ text: '비밀번호를 변경했어요', ok: true });
      toast('비밀번호를 변경했어요');
    } catch (e) {
      setPwMsg({ text: errMsg(e), ok: false });
    }
  };

  const doLogout = async () => {
    await logout();
    router.push('/login');
  };

  const photoUrl = profile?.profileImageUrl || '';

  return (
    <>
      <PageHead title="프로필" desc="닉네임·연락처·주소 관리" />
      <div className="box">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h3 style={{ margin: 0 }}>회원정보관리</h3>
          <button className="ghost act small" onClick={() => void doLogout()}>
            로그아웃
          </button>
        </div>
        <p style={{ color: '#666', fontSize: 12, margin: '6px 0 8px' }}>
          로그인 계정: {profile?.username || user?.username}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {photoUrl ? (
            <img id="profileImg" className="mypage-avatar" src={assetUrl(photoUrl)} alt="프로필 사진" />
          ) : (
            <div
              id="profileImg"
              className="mypage-avatar"
              role="img"
              aria-label="기본 프로필 아이콘"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999' }}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" width="46" height="46" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7v1H4v-1z" />
              </svg>
            </div>
          )}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void onPhoto(e)}
              aria-label="프로필 사진 선택"
              disabled={uploading}
            />
            {photoUrl ? (
              <button
                type="button"
                className="ghost act small"
                onClick={() => void removePhoto()}
                disabled={uploading}
              >
                사진 삭제
              </button>
            ) : null}
            {uploading ? <span className="muted">업로드 중...</span> : null}
          </div>
        </div>
        <div className="formgrid" style={{ marginTop: 12 }}>
          <span>아이디</span>
          <input id="pfId" value={profile?.username || ''} readOnly />
          <span>닉네임</span>
          <input id="pfName" value={nickname} onChange={(e) => setNickname(e.target.value)} />
          <span>연락처</span>
          <input id="pfPhone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <span>주소</span>
          <input id="pfAddr" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <p>
          <button className="act" onClick={() => void saveProfile()} disabled={saving}>
            저장
          </button>
        </p>
      </div>

      <div className="box" style={{ marginTop: 10 }}>
        <h3 style={{ margin: '0 0 8px' }}>비밀번호 변경</h3>
        <div className="formgrid">
          <span>현재 비밀번호</span>
          <input
            id="pfPwCur"
            type="password"
            placeholder="현재 비밀번호"
            value={pwCur}
            onChange={(e) => setPwCur(e.target.value)}
          />
          <span>새 비밀번호</span>
          <input
            id="pfPwNew"
            type="password"
            placeholder="8~20자 영문·숫자·특수문자"
            value={pwNew}
            onChange={(e) => setPwNew(e.target.value)}
          />
          <span>새 비밀번호 확인</span>
          <input
            id="pfPwNew2"
            type="password"
            placeholder="새 비밀번호를 다시 입력하세요"
            value={pwNew2}
            onChange={(e) => setPwNew2(e.target.value)}
          />
        </div>
        <p>
          <button className="act" onClick={() => void changePassword()}>
            비밀번호 변경
          </button>{' '}
          <span id="pfPwMsg" className={pwMsg.ok ? 'inline-ok' : 'inline-err'}>
            {pwMsg.text}
          </span>
        </p>
      </div>
    </>
  );
}

export default function ProfilePage() {
  return (
    <RequireUser>
      <ProfileInner />
    </RequireUser>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get, patch, post } from '@/lib/api';
import { toast, useAdminFlagsStore, useAuthStore } from '@/lib/store';
import type { MemberDto, PageResult, SettingsDto } from '@/lib/types';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SettingsDto | null>(null);
  const [members, setMembers] = useState<MemberDto[]>([]);
  const [memberTotal, setMemberTotal] = useState(0);
  const [defaultSafety, setDefaultSafety] = useState('10');
  const [busy, setBusy] = useState(false);
  const setFlags = useAdminFlagsStore((s) => s.setFlags);

  const loadSettings = useCallback(async () => {
    try {
      const s = await get<SettingsDto>('/admin/settings');
      setSettings(s);
      setDefaultSafety(String(s.defaultSafetyStock));
      setFlags({ autoOrderEnabled: s.autoOrderEnabled, forecastEnabled: s.forecastEnabled });
    } catch (e) {
      toast(errMsg(e));
    }
  }, [setFlags]);

  const loadMembers = useCallback(async () => {
    try {
      const res = await get<PageResult<MemberDto>>('/admin/members?page=1&size=100');
      setMembers(res.content);
      setMemberTotal(res.total);
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void loadSettings();
    void loadMembers();
  }, [loadSettings, loadMembers]);

  const toggleForecast = async () => {
    if (!settings) return;
    try {
      const updated = await patch<SettingsDto>('/admin/settings', {
        forecastEnabled: !settings.forecastEnabled,
      });
      setSettings(updated);
      setFlags({ autoOrderEnabled: updated.autoOrderEnabled, forecastEnabled: updated.forecastEnabled });
      toast(`발주 추천 자동관리를 ${updated.forecastEnabled ? 'ON' : 'OFF'}로 바꿨어요`);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const toggleAutoOrder = async () => {
    if (!settings) return;
    try {
      const updated = await patch<SettingsDto>('/admin/settings', {
        autoOrderEnabled: !settings.autoOrderEnabled,
      });
      setSettings(updated);
      setFlags({ autoOrderEnabled: updated.autoOrderEnabled, forecastEnabled: updated.forecastEnabled });
      toast(
        updated.autoOrderEnabled
          ? '자동발주를 ON으로 바꿨어요 · 발주 탭이 잠겼어요'
          : '자동발주를 OFF로 바꿨어요 · 발주 탭을 사용할 수 있어요',
      );
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const saveSafety = async () => {
    const value = Math.max(0, Math.round(Number(defaultSafety) || 0));
    try {
      const updated = await patch<SettingsDto>('/admin/settings', { defaultSafetyStock: value });
      setSettings(updated);
      setDefaultSafety(String(updated.defaultSafetyStock));
      toast('저장했어요');
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const resetData = async () => {
    if (!window.confirm('데이터를 초기화할까요? 모든 데이터가 데모 초기값으로 되돌아갑니다.')) return;
    setBusy(true);
    try {
      await post<void>('/admin/settings/reset');
      // Re-seeding recreates every row (new ids) and clears refresh tokens, so the current session ends here.
      useAuthStore.setState({ user: null, accessToken: null, authReady: true });
      window.location.href = '/login';
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleMember = async (m: MemberDto) => {
    try {
      const updated = await patch<MemberDto>(`/admin/members/${m.id}/status`, { active: !m.active });
      setMembers((prev) => prev.map((x) => (x.id === m.id ? updated : x)));
      toast(`${updated.nickname} 회원을 ${updated.status} 상태로 바꿨어요`);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  return (
    <>
      <PageHead
        title="설정"
        desc="발주 추천 ON/OFF · 자동발주 ON/OFF · 기본 안전재고 · 회원 관리(관리자 1:N 사용자)"
      />

      <div className="box">
        {settings ? (
          <>
            <p>
              발주 추천 자동관리{' '}
              <button className="act" onClick={() => void toggleForecast()}>
                {settings.forecastEnabled ? 'ON' : 'OFF'}
              </button>{' '}
              <span style={{ color: '#666' }}>
                최근 84일 일별 순판매로 이동평균(7일)과 지수평활법(α=0.3)을 비교해 WAPE가 낮은 방식으로 발주량을 자동
                계산해요 (표시 기간 +{settings.forecastDisplayDays}일 고정, OFF면 추천·발주 사용 불가)
              </span>
            </p>
            <p>
              자동발주{' '}
              <button className="act" onClick={() => void toggleAutoOrder()}>
                {settings.autoOrderEnabled ? 'ON' : 'OFF'}
              </button>{' '}
              <span style={{ color: '#666' }}>
                ON이면 관리자 발주 탭이 잠기고(회색 처리) 수동 발주를 건드릴 수 없어요. OFF이면 발주 탭에서
                전체발주·선택발주를 사용할 수 있어요.
              </span>
            </p>
            <p>
              기본 안전재고{' '}
              <input
                id="defSafety"
                type="number"
                min={0}
                value={defaultSafety}
                style={{ width: 80 }}
                onChange={(e) => setDefaultSafety(e.target.value)}
              />{' '}
              <button className="ghost act" onClick={() => void saveSafety()}>
                저장
              </button>{' '}
              <span className="help-note">새 상품 등록 시 기본값으로 사용</span>
            </p>
            <p>
              <button className="ghost act" onClick={() => void resetData()} disabled={busy}>
                데이터 초기화
              </button>{' '}
              <span className="help-note">모든 데이터를 지우고 데모 초기값으로 되돌립니다</span>
            </p>
          </>
        ) : (
          <div className="boot-loading">불러오는 중...</div>
        )}
      </div>

      <div className="box" style={{ marginTop: 10 }}>
        <h3 style={{ margin: '0 0 6px' }}>
          회원 관리{' '}
          <span className="muted" style={{ fontSize: 12 }}>
            관리자 1명 : 사용자 {memberTotal}명 (1:N)
          </span>
        </h3>
        <table>
          <thead>
            <tr>
              <th>아이디</th>
              <th>닉네임</th>
              <th>연락처</th>
              <th>주소</th>
              <th>가입일</th>
              <th>상태</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {members.length ? (
              members.map((m) => (
                <tr key={m.id}>
                  <td>{m.username}</td>
                  <td>{m.nickname}</td>
                  <td>{m.phone || '-'}</td>
                  <td>{m.address || '-'}</td>
                  <td>{m.joinedAt}</td>
                  <td>
                    <StatusBadge status={m.status} />
                  </td>
                  <td>
                    <button className="ghost act small" onClick={() => void toggleMember(m)}>
                      {m.active ? '비활성화' : '활성화'}
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: '#888' }}>
                  회원이 없어요
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

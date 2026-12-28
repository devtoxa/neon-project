'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get, post } from '@/lib/api';
import { toast, useAdminFlagsStore } from '@/lib/store';
import type { CandidatePage, PurchaseDto, SettingsDto } from '@/lib/types';

const CATS = ['전체', '조명', '전기', '철물'];

/**
 * 발주하기: stock-shortage / forecast-shortage candidates. Check and place:
 * - 전체발주: every candidate in the current filter (category + search) ordered with recommended qty
 * - 선택발주: only checked candidates (across pages)
 * Placing an order immediately adds stock (INBOUND) — no separate receiving step.
 */
export default function AdminOrdersPage() {
  const router = useRouter();
  const [category, setCategory] = useState('전체');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CandidatePage | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [placing, setPlacing] = useState(false);

  // 자동발주 ON이면 발주 탭을 잠근다. (설정 페이지에서 토글하면 store가 즉시 갱신됨)
  const autoOrderEnabled = useAdminFlagsStore((s) => s.autoOrderEnabled);
  const setFlags = useAdminFlagsStore((s) => s.setFlags);
  const [flagsReady, setFlagsReady] = useState(autoOrderEnabled !== null);

  useEffect(() => {
    if (autoOrderEnabled !== null) {
      setFlagsReady(true);
      return;
    }
    let alive = true;
    get<SettingsDto>('/admin/settings')
      .then((s) => {
        if (!alive) return;
        setFlags({ autoOrderEnabled: s.autoOrderEnabled, forecastEnabled: s.forecastEnabled });
        setFlagsReady(true);
      })
      .catch((e) => {
        if (!alive) return;
        toast(errMsg(e));
        setFlagsReady(true);
      });
    return () => {
      alive = false;
    };
  }, [autoOrderEnabled, setFlags]);

  const load = useCallback(async (cat: string, query: string, p: number) => {
    try {
      const res = await get<CandidatePage>(
        `/admin/forecast/candidates?category=${encodeURIComponent(cat)}&q=${encodeURIComponent(query)}&page=${p}&size=5`,
      );
      setData(res);
      if (res.page !== p) setPage(res.page);
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    // 자동발주 ON(또는 설정 확인 중)이면 후보를 불러오지 않는다.
    if (autoOrderEnabled !== false) return;
    void load(category, q, page);
  }, [category, q, page, load, autoOrderEnabled]);

  const visible = data?.content ?? [];
  const allSel = visible.length > 0 && visible.every((p) => selectedIds.includes(p.productId));

  const toggle = (id: number, on: boolean) => {
    setSelectedIds((prev) => {
      if (on) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((x) => x !== id);
    });
  };

  const toggleVisible = (on: boolean) => {
    const ids = visible.map((p) => p.productId);
    setSelectedIds((prev) => {
      if (on) return Array.from(new Set([...prev, ...ids]));
      return prev.filter((id) => !ids.includes(id));
    });
  };

  const placeOrder = async (mode: 'ALL' | 'SELECTED') => {
    if (mode === 'SELECTED' && selectedIds.length === 0) {
      toast('발주할 상품을 체크해 주세요');
      return;
    }
    setPlacing(true);
    try {
      const body =
        mode === 'ALL'
          ? { mode: 'ALL', category: category === '전체' ? null : category, q }
          : { mode: 'SELECTED', productIds: selectedIds };
      const res = await post<PurchaseDto>('/admin/purchases/auto-order', body);
      const label = mode === 'ALL' ? '전체발주' : '선택발주';
      toast(`${label} 완료: ${res.purchaseNo} (${res.items.length}종) · 재고에 반영했어요`);
      const ordered = new Set(res.items.map((i) => i.productId));
      setSelectedIds((prev) => prev.filter((id) => !ordered.has(id)));
      await load(category, q, page);
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setPlacing(false);
    }
  };

  const forecastOff = data !== null && !data.forecastEnabled;

  if (!flagsReady) {
    return (
      <>
        <PageHead
          title="발주하기"
          desc="재고 부족과 수요예측 부족 상품을 모아 보여줘요 · 체크 후 전체발주하면 재고에 바로 반영돼요"
        />
        <div className="boot-loading">설정을 확인하는 중...</div>
      </>
    );
  }

  if (autoOrderEnabled === null) {
    return (
      <>
        <PageHead
          title="발주하기"
          desc="재고 부족과 수요예측 부족 상품을 모아 보여줘요 · 체크 후 전체발주하면 재고에 바로 반영돼요"
        />
        <div className="box">설정을 확인하지 못했어요. 새로고침 후 다시 시도해 주세요.</div>
      </>
    );
  }

  // 자동발주가 켜져 있으면 발주 탭을 건드릴 수 없도록 안내만 표시한다.
  if (autoOrderEnabled) {
    return (
      <>
        <PageHead
          title="발주하기"
          desc="재고 부족과 수요예측 부족 상품을 모아 보여줘요 · 체크 후 전체발주하면 재고에 바로 반영돼요"
        />
        <div className="box" id="autoOrderLocked">
          <b>자동발주가 켜져 있어 발주 탭을 사용할 수 없어요.</b>
          <p className="muted" style={{ marginTop: 6, lineHeight: 1.5 }}>
            자동발주가 ON인 동안에는 수동 발주(전체발주·선택발주)를 건드릴 수 없어요.
            <br />
            발주 탭을 사용하려면 설정에서 자동발주를 OFF로 바꿔 주세요.
          </p>
          <p style={{ marginTop: 10 }}>
            <button className="act" onClick={() => router.push('/admin/settings')}>
              설정으로 이동
            </button>
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHead
        title="발주하기"
        desc="재고 부족과 수요예측 부족 상품을 모아 보여줘요 · 체크 후 전체발주하면 재고에 바로 반영돼요"
      />

      {forecastOff ? (
        <div className="box">발주 추천이 꺼져 있어요. 설정에서 켜면 발주량을 계산해요.</div>
      ) : (
        <>
          <div className="toolbar">
            <input
              id="qOrder"
              placeholder="상품명 검색"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
            <span>발주 필요 {data?.total ?? 0}종</span>
            <span className="grow" />
            <button
              className="act small"
              disabled={!data || data.total === 0 || placing}
              onClick={() => void placeOrder('ALL')}
            >
              전체발주{data && data.total ? ` (${data.total}종)` : ''}
            </button>
            <button
              className="ghost act small"
              disabled={selectedIds.length === 0 || placing}
              onClick={() => void placeOrder('SELECTED')}
            >
              선택발주{selectedIds.length ? ` (${selectedIds.length}종)` : ''}
            </button>
          </div>
          <div className="chips">
            {CATS.map((c) => (
              <button
                key={c}
                className={'chip ' + (category === c ? 'on' : '')}
                onClick={() => {
                  setCategory(c);
                  setPage(1);
                }}
              >
                {c}
              </button>
            ))}
          </div>

          {!data ? (
            <div className="boot-loading">불러오는 중...</div>
          ) : visible.length ? (
            <>
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 72 }}>
                      <label className="checkbox-line" style={{ justifyContent: 'center' }}>
                        <input
                          type="checkbox"
                          checked={allSel}
                          title="현재 페이지 전체 선택"
                          onChange={(e) => toggleVisible(e.target.checked)}
                        />
                        선택
                      </label>
                    </th>
                    <th>상품</th>
                    <th>현재 재고</th>
                    <th>추천 발주량</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => (
                    <tr
                      key={p.productId}
                      style={{ cursor: 'pointer' }}
                      onClick={() => router.push(`/admin/products/${p.productId}`)}
                    >
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.productId)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => toggle(p.productId, e.target.checked)}
                        />
                      </td>
                      <td>
                        <span className="name-cell">
                          <span className="name-text">{p.name}</span>
                          <span className="flag-slot">
                            {p.lowStock ? (
                              <span className="low-badge">재고부족</span>
                            ) : (
                              <StatusBadge status="수요예측부족" />
                            )}
                          </span>
                        </span>
                      </td>
                      <td>{p.stock}개</td>
                      <td>{p.recommendedQty}개</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager page={data.page} totalPages={data.totalPages} onChange={setPage} />
            </>
          ) : (
            <div className="box">발주가 필요한 상품이 없어요.</div>
          )}
        </>
      )}
    </>
  );
}

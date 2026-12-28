'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get, post } from '@/lib/api';
import { toast } from '@/lib/store';
import type { AdminProduct, InventoryResponse } from '@/lib/types';

const CATS = ['전체', '조명', '전기', '철물'];

/** Inventory list: sorted by shortage first (stock - safetyStock asc); −/input/+ drafts are applied with ✓ 확인. */
export default function AdminInventoryPage() {
  const router = useRouter();
  const [category, setCategory] = useState('전체');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  const load = useCallback(async (cat: string, query: string, p: number) => {
    try {
      const res = await get<InventoryResponse>(
        `/admin/inventory?category=${encodeURIComponent(cat)}&q=${encodeURIComponent(query)}&page=${p}&size=5`,
      );
      setData(res);
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    setDrafts({});
    void load(category, q, page);
  }, [category, q, page, load]);

  const setDraft = (id: number, val: string) => setDrafts((prev) => ({ ...prev, [id]: val }));

  const bump = (p: AdminProduct, delta: number) => {
    const raw = drafts[p.id];
    const cur = raw !== undefined ? parseInt(raw, 10) : p.stock;
    const base = Number.isNaN(cur) ? p.stock : cur;
    setDraft(p.id, String(Math.max(0, base + delta)));
  };

  const confirmEdit = async (p: AdminProduct) => {
    const raw = drafts[p.id];
    const target = parseInt(raw ?? '', 10);
    if (raw === undefined || raw === '' || Number.isNaN(target) || target < 0) {
      toast('재고 수량을 확인하세요');
      return;
    }
    if (target !== p.stock) {
      try {
        await post<AdminProduct>(`/admin/inventory/${p.id}/adjust`, {
          stock: target,
          note: '관리자 재고 수정',
        });
        toast(`${p.name} 재고를 ${target}개로 확인·적용했어요`);
      } catch (e) {
        toast(errMsg(e));
        return;
      }
    }
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[p.id];
      return next;
    });
    await load(category, q, page);
  };

  const cancelEdit = (id: number) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const list = data?.content ?? [];

  return (
    <>
      <PageHead
        title="재고 수량"
        desc="지금 있는 수량을 확인하고 직접 수정해요 · 부족한 상품 우선"
      />
      <div className="toolbar">
        <input
          id="qInv"
          placeholder="상품명 검색"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <span>
          총 {data?.total ?? 0}개 · 재고 부족 {data?.lowCount ?? 0}개
        </span>
        <button className="ghost act" onClick={() => router.push('/admin/inventory/movements')}>
          재고 변동 이력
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
      ) : list.length ? (
        <>
          <table>
            <thead>
              <tr>
                <th>상품</th>
                <th>분류</th>
                <th>재고</th>
                <th>재고량</th>
                <th>판매량</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const draft = drafts[p.id];
                const val = draft !== undefined ? draft : String(p.stock);
                const changed = draft !== undefined && draft !== String(p.stock);
                return (
                  <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => router.push(`/admin/products/${p.id}`)}>
                    <td>
                      <span className="name-cell">
                        <span className="name-text">{p.name}</span>
                        <span className="flag-slot">
                          {p.stock < p.safetyStock ? <span className="low-badge">재고부족</span> : null}
                        </span>
                      </span>
                    </td>
                    <td>{p.category}</td>
                    <td style={{ whiteSpace: 'nowrap' }} className={changed ? 'stock-changed' : ''}>
                      <div className="stock-ctrl" onClick={(e) => e.stopPropagation()}>
                        <button className="ghost act small" onClick={() => bump(p, -1)}>
                          −
                        </button>
                        <input
                          id={`stockQty_${p.id}`}
                          type="number"
                          min={0}
                          value={val}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setDraft(p.id, e.target.value)}
                        />
                        <button className="ghost act small" onClick={() => bump(p, 1)}>
                          +
                        </button>
                      </div>
                      <div className="stock-sub">
                        <span className="stock-btns">
                          <button
                            className="act small"
                            id={`stockConfirm_${p.id}`}
                            style={{ visibility: changed ? 'visible' : 'hidden' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              void confirmEdit(p);
                            }}
                          >
                            ✓ 확인
                          </button>{' '}
                          <button
                            className="ghost act small"
                            id={`stockCancel_${p.id}`}
                            style={{ visibility: changed ? 'visible' : 'hidden' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              cancelEdit(p.id);
                            }}
                          >
                            ✕ 취소
                          </button>
                        </span>
                      </div>
                    </td>
                    <td className="stock-actions">
                      <span className="stock-now" id={`stockNow_${p.id}`}>
                        현재 {p.stock}개
                      </span>
                    </td>
                    <td>{p.salesCount}개</td>
                    <td>
                      <span className="status-slot">
                        <StatusBadge status={p.status} />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pager page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : (
        <div className="box">검색 결과가 없어요</div>
      )}
    </>
  );
}

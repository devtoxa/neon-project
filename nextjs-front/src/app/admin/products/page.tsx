'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get, patch } from '@/lib/api';
import { won } from '@/lib/format';
import { toast } from '@/lib/store';
import type { AdminProduct, ProductListResponse } from '@/lib/types';

const CATS = ['전체', '조명', '전기', '철물'];
const STATUSES = ['판매중', '중지', '취소'];

export default function AdminProductsPage() {
  const router = useRouter();
  const [category, setCategory] = useState('전체');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ProductListResponse | null>(null);

  const load = useCallback(async (cat: string, query: string, p: number) => {
    try {
      const res = await get<ProductListResponse>(
        `/admin/products?category=${encodeURIComponent(cat)}&q=${encodeURIComponent(query)}&page=${p}&size=5`,
      );
      setData(res);
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load(category, q, page);
  }, [category, q, page, load]);

  const changeStatus = async (p: AdminProduct, status: string) => {
    try {
      const updated = await patch<AdminProduct>(`/admin/products/${p.id}/status`, { status });
      setData((prev) =>
        prev ? { ...prev, content: prev.content.map((x) => (x.id === p.id ? updated : x)) } : prev,
      );
      toast(`${p.name} 상태를 "${status}"로 변경했어요`);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const list = data?.content ?? [];

  return (
    <>
      <PageHead title="상품 목록" desc="팔고 있는 상품을 등록·수정하고 상태를 바꿔요" />
      <div className="toolbar">
        <button className="act" onClick={() => router.push('/admin/products/new')}>
          상품 추가
        </button>
        <input
          id="qAdmin"
          placeholder="상품명 검색"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <span>
          총 {data?.total ?? 0}개 · 공개 {data?.publicCount ?? 0}개
        </span>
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
                <th>브랜드</th>
                <th>가격</th>
                <th>위치</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => router.push(`/admin/products/${p.id}`)}>
                  <td>
                    <span className="name-cell">
                      <span className="name-text">{p.name}</span>
                      <span className="flag-slot">{!p.publicYn ? <StatusBadge status="비공개" /> : null}</span>
                    </span>
                  </td>
                  <td>{p.category}</td>
                  <td>{p.brand}</td>
                  <td>{won(p.price)}</td>
                  <td>{p.location || '-'}</td>
                  <td>
                    <select
                      className="status-select"
                      value={p.status}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => void changeStatus(p, e.target.value)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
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

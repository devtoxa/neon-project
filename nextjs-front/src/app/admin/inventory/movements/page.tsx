'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import { errMsg, get } from '@/lib/api';
import { toast } from '@/lib/store';
import type { MovementDto, PageResult } from '@/lib/types';

export default function AdminStockMovementsPage() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageResult<MovementDto> | null>(null);

  const load = useCallback(async (query: string, p: number) => {
    try {
      setData(
        await get<PageResult<MovementDto>>(
          `/admin/stock-movements?q=${encodeURIComponent(query)}&page=${p}&size=5`,
        ),
      );
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load(q, page);
  }, [q, page, load]);

  const list = data?.content ?? [];

  return (
    <>
      <PageHead title="재고 변동 이력" desc="모든 재고 변동은 거래 단위로 기록됩니다" />
      <p>
        <button className="ghost act" onClick={() => router.back()}>
          ← 뒤로
        </button>
      </p>
      <div className="toolbar">
        <input
          id="qMov"
          placeholder="상품·유형·사유·거래번호 검색"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <span>총 {data?.total ?? 0}건</span>
      </div>

      {!data ? (
        <div className="boot-loading">불러오는 중...</div>
      ) : list.length ? (
        <>
          <table>
            <thead>
              <tr>
                <th>일시</th>
                <th>상품</th>
                <th>유형</th>
                <th>변동</th>
                <th>이전 → 이후</th>
                <th>사유/참조</th>
                <th>담당자</th>
              </tr>
            </thead>
            <tbody>
              {list.map((mv) => (
                <tr key={mv.id}>
                  <td>{mv.datetime}</td>
                  <td>{mv.productName}</td>
                  <td>{mv.type}</td>
                  <td>
                    {mv.qty > 0 ? '+' : ''}
                    {mv.qty}
                  </td>
                  <td>
                    {mv.before} → <b>{mv.after}</b>
                  </td>
                  <td>
                    {mv.note} {mv.refNo ? <span className="badge">{mv.refNo}</span> : null}
                  </td>
                  <td>{mv.actor}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : (
        <div className="box">재고 변동 이력이 없어요</div>
      )}
    </>
  );
}

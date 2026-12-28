'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get } from '@/lib/api';
import { toast } from '@/lib/store';
import type { InquirySummary, PageResult } from '@/lib/types';

export default function AdminInquiriesPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageResult<InquirySummary> | null>(null);

  const load = useCallback(async (p: number) => {
    try {
      setData(await get<PageResult<InquirySummary>>(`/admin/inquiries?page=${p}&size=5`));
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load(page);
  }, [page, load]);

  const list = data?.content ?? [];

  return (
    <>
      <PageHead title="고객문의" desc="고객 질문에 답변해요 · Q/A 답글" />
      {!data ? (
        <div className="boot-loading">불러오는 중...</div>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>번호</th>
                <th>제목</th>
                <th>고객</th>
                <th>날짜</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {list.length ? (
                list.map((q) => (
                  <tr
                    key={q.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => router.push(`/admin/inquiries/${q.id}`)}
                  >
                    <td>{q.id}</td>
                    <td>{q.title}</td>
                    <td>{q.customer}</td>
                    <td>{q.date}</td>
                    <td>
                      <StatusBadge status={q.status} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: '#888' }}>
                    문의가 없어요
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <Pager page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </>
  );
}

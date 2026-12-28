'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import RequireUser from '@/components/RequireUser';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get, post } from '@/lib/api';
import { toast } from '@/lib/store';
import type { InquiryDetail, InquirySummary, PageResult } from '@/lib/types';

function InquiriesInner() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageResult<InquirySummary> | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);

  const load = useCallback(async (p: number) => {
    try {
      setData(await get<PageResult<InquirySummary>>(`/shop/inquiries/me?page=${p}&size=5`));
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load(page);
  }, [page, load]);

  const writeInquiry = async () => {
    if (!title.trim() || !body.trim()) {
      toast('제목과 내용을 입력하세요');
      return;
    }
    setPosting(true);
    try {
      await post<InquiryDetail>('/shop/inquiries', { title: title.trim(), body: body.trim() });
      setTitle('');
      setBody('');
      toast('문의가 등록됐어요. 관리자 고객문의에도 보여요');
      if (page === 1) await load(1);
      else setPage(1);
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setPosting(false);
    }
  };

  const list = data?.content ?? [];

  return (
    <>
      <PageHead title="문의" desc="내 문의 작성과 답변 확인" />
      <div className="box" style={{ marginBottom: 12 }}>
        <b>문의 작성</b>
        <p>
          <input
            id="inqTitle"
            placeholder="제목"
            style={{ width: '100%' }}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </p>
        <p>
          <textarea
            id="inqBody"
            placeholder="내용"
            rows={3}
            style={{ width: '100%' }}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </p>
        <button className="act" onClick={() => void writeInquiry()} disabled={posting}>
          문의 등록
        </button>
      </div>

      {data === null ? (
        <div className="boot-loading">문의를 불러오는 중...</div>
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
                  <tr key={q.id} style={{ cursor: 'pointer' }} onClick={() => router.push(`/user/inquiries/${q.id}`)}>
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
                    작성한 문의가 없어요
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

export default function UserInquiriesPage() {
  return (
    <RequireUser>
      <InquiriesInner />
    </RequireUser>
  );
}

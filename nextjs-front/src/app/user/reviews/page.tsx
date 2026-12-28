'use client';

import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import RequireUser from '@/components/RequireUser';
import { del, errMsg, get } from '@/lib/api';
import { toast } from '@/lib/store';
import type { PageResult, ReviewDto } from '@/lib/types';

function ReviewsInner() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageResult<ReviewDto> | null>(null);

  const load = useCallback(async (query: string, p: number) => {
    try {
      const d = await get<PageResult<ReviewDto>>(
        `/shop/reviews/me?q=${encodeURIComponent(query)}&page=${p}&size=5`,
      );
      setData(d);
      if (d.page !== p) setPage(d.page);
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load(q, page);
  }, [q, page, load]);

  const removeReview = async (id: number) => {
    if (!window.confirm('작성한 리뷰 댓글을 삭제할까요?')) return;
    try {
      await del(`/shop/reviews/${id}`);
      toast('리뷰 댓글을 삭제했어요');
      await load(q, page);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const list = data?.content ?? [];

  return (
    <>
      <PageHead title="내 리뷰" desc="내가 쓴 리뷰를 확인·삭제해요" />
      <div className="toolbar">
        <b>내가 작성한 리뷰 댓글</b>
        <span className="muted">{data?.total ?? 0}개</span>
        <span className="grow" />
        <input
          id="qMyRev"
          placeholder="상품·내용 검색"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
      </div>
      {data === null ? (
        <div className="boot-loading">리뷰를 불러오는 중...</div>
      ) : list.length ? (
        <>
          <table>
            <thead>
              <tr>
                <th>상품</th>
                <th>평점</th>
                <th>내용</th>
                <th>작성일</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td>{r.productName}</td>
                  <td style={{ color: '#f5a623' }}>{'★'.repeat(r.rating)}</td>
                  <td>{r.body}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{r.createdAt || '-'}</td>
                  <td>
                    <button className="ghost act small" onClick={() => void removeReview(r.id)}>
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : (
        <div className="box">
          작성한 리뷰 댓글이 없어요. 배송 완료된 주문은 주문/배송 조회에서 리뷰를 작성할 수 있어요.
        </div>
      )}
    </>
  );
}

export default function UserReviewsPage() {
  return (
    <RequireUser>
      <ReviewsInner />
    </RequireUser>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import Modal from '@/components/Modal';
import PageHead from '@/components/PageHead';
import RequireUser from '@/components/RequireUser';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get, post } from '@/lib/api';
import { won } from '@/lib/format';
import { toast } from '@/lib/store';
import type { OrderDto, ReviewDto } from '@/lib/types';

function OrdersInner() {
  const [orders, setOrders] = useState<OrderDto[] | null>(null);
  const [reviewOrder, setReviewOrder] = useState<OrderDto | null>(null);
  const [revProductId, setRevProductId] = useState<number>(0);
  const [revRating, setRevRating] = useState(5);
  const [revBody, setRevBody] = useState('');
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    try {
      setOrders(await get<OrderDto[]>('/shop/orders/me'));
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refundReq = async (orderNo: string) => {
    try {
      await post<OrderDto>(`/shop/orders/${encodeURIComponent(orderNo)}/refund`);
      toast('환불을 신청했어요');
      await load();
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const openReview = (o: OrderDto) => {
    if (o.state !== '배송 완료') {
      toast('배송 완료된 주문만 리뷰 댓글을 작성할 수 있어요');
      return;
    }
    const items = o.items.filter((it) => it.productId != null);
    if (!items.length) {
      toast('리뷰를 작성할 상품이 없어요');
      return;
    }
    setReviewOrder(o);
    setRevProductId(items[0].productId as number);
    setRevRating(5);
    setRevBody('');
  };

  const submitReview = async () => {
    if (!reviewOrder) return;
    if (reviewOrder.state !== '배송 완료') {
      toast('배송 완료된 주문만 리뷰 댓글을 작성할 수 있어요');
      return;
    }
    if (!revBody.trim()) {
      toast('댓글 내용을 입력하세요');
      return;
    }
    setPosting(true);
    try {
      await post<ReviewDto>(`/shop/orders/${encodeURIComponent(reviewOrder.orderNo)}/reviews`, {
        productId: revProductId,
        rating: revRating,
        body: revBody.trim(),
      });
      toast('리뷰 댓글을 등록했어요. 상품 상세에 공개됩니다');
      setReviewOrder(null);
      await load();
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setPosting(false);
    }
  };

  const list = orders ?? [];
  const reviewItems = reviewOrder ? reviewOrder.items.filter((it) => it.productId != null) : [];

  return (
    <>
      <PageHead title="주문/배송 조회" desc="주문 상태·배송 조회·환불 신청·리뷰 작성" />
      {orders === null ? (
        <div className="boot-loading">주문 내역을 불러오는 중...</div>
      ) : list.length ? (
        <table>
          <thead>
            <tr>
              <th>주문번호</th>
              <th>날짜</th>
              <th>내용</th>
              <th>상태</th>
              <th>금액</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.orderNo}>
                <td>{o.orderNo}</td>
                <td>{o.date}</td>
                <td className="order-items">{o.items.map((it) => `${it.name} x${it.qty}`).join(', ')}</td>
                <td>
                  <StatusBadge status={o.state} />
                </td>
                <td>{won(o.total)}</td>
                <td>
                  <div className="order-actions">
                    {o.state === '배송 완료' ? (
                      <button className="act small" onClick={() => openReview(o)}>
                        리뷰 쓰기
                      </button>
                    ) : null}
                    {!['환불요청', '환불완료', '취소'].includes(o.state) ? (
                      <button className="ghost act small" onClick={() => void refundReq(o.orderNo)}>
                        환불 신청
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="box">주문 내역이 없어요</div>
      )}

      <Modal open={!!reviewOrder} onClose={() => setReviewOrder(null)}>
        {reviewOrder ? (
          <>
            <h3 style={{ marginTop: 0 }}>리뷰 댓글 작성</h3>
            <p className="muted">{reviewOrder.orderNo} · 배송 완료 · 작성한 댓글은 상품 상세에 공개됩니다</p>
            <p>
              상품{' '}
              <select value={revProductId} onChange={(e) => setRevProductId(Number(e.target.value))}>
                {reviewItems.map((it) => (
                  <option key={it.productId as number} value={it.productId as number}>
                    {it.name}
                  </option>
                ))}
              </select>
            </p>
            <p>
              별점{' '}
              <select value={revRating} onChange={(e) => setRevRating(Number(e.target.value))}>
                <option value={5}>★★★★★ 5점</option>
                <option value={4}>★★★★☆ 4점</option>
                <option value={3}>★★★☆☆ 3점</option>
                <option value={2}>★★☆☆☆ 2점</option>
                <option value={1}>★☆☆☆☆ 1점</option>
              </select>
            </p>
            <p>
              <textarea
                rows={4}
                style={{ width: '100%' }}
                placeholder="상품에 대한 댓글을 남겨주세요. 다른 고객도 볼 수 있어요."
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
              />
            </p>
            <p>
              <button className="act" onClick={() => void submitReview()} disabled={posting}>
                댓글 등록
              </button>{' '}
              <button className="ghost act" onClick={() => setReviewOrder(null)}>
                취소
              </button>
            </p>
          </>
        ) : null}
      </Modal>
    </>
  );
}

export default function UserOrdersPage() {
  return (
    <RequireUser>
      <OrdersInner />
    </RequireUser>
  );
}

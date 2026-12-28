'use client';

import { errMsg, patch } from '@/lib/api';
import { ADMIN_ORDER_STATUSES } from '@/lib/format';
import { toast } from '@/lib/store';
import type { OrderDto } from '@/lib/types';

/**
 * Admin order state controls. State flow: 접수 → 준비 중 → 배송 중 → 배송 완료 / 환불요청 → 환불완료.
 * 배송 완료 records doneAt (revenue recognition); 환불완료 restores stock and reverses sales.
 */
export default function OrderActions({
  orderNo,
  state,
  showSelect,
  onChanged,
}: {
  orderNo: string;
  state: string;
  showSelect?: boolean;
  onChanged: (updated: OrderDto) => void;
}) {
  const change = async (next: string) => {
    if (next === state) return;
    try {
      const updated = await patch<OrderDto>(`/admin/orders/${encodeURIComponent(orderNo)}/status`, { state: next });
      if (next === '배송 완료') toast('배송 완료 처리했어요 · 오늘 매출에 반영됐어요');
      else if (next === '환불완료') toast('환불완료 처리, 재고 복원했어요');
      else toast(`판매 상태를 "${next}"로 변경했어요`);
      onChanged(updated);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const quick =
    state === '접수'
      ? { label: '준비 시작', next: '준비 중', cls: 'ghost' }
      : state === '준비 중'
        ? { label: '배송 시작', next: '배송 중', cls: 'ghost' }
        : state === '배송 중'
          ? { label: '배송 완료', next: '배송 완료', cls: 'act' }
          : state === '환불요청'
            ? { label: '환불 완료', next: '환불완료', cls: 'act' }
            : null;

  if (state === '배송 완료') {
    return <span className="muted">배송 완료 · 매출 반영</span>;
  }
  if (state === '환불완료') {
    return <span className="muted">환불 완료</span>;
  }
  if (state === '취소') {
    return <span style={{ color: '#aaa' }}>-</span>;
  }

  return (
    <span className="order-actions" onClick={(e) => e.stopPropagation()}>
      {quick ? (
        <button
          type="button"
          className={`${quick.cls} small`}
          onClick={() => void change(quick.next)}
        >
          {quick.label}
        </button>
      ) : null}
      {showSelect ? (
        <select value={state} onChange={(e) => void change(e.target.value)} aria-label="판매 상태 변경">
          {ADMIN_ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      ) : null}
    </span>
  );
}

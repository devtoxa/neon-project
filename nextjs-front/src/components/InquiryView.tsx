'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { errMsg, get, post } from '@/lib/api';
import { toast } from '@/lib/store';
import type { InquiryDetail } from '@/lib/types';
import PageHead from './PageHead';
import StatusBadge from './StatusBadge';

/**
 * Inquiry detail (Q/A thread). Customers can reply and mark 해결됨 themselves;
 * admins can only reply (해결됨 is customer-only, enforced by the server too).
 */
export default function InquiryView({ id, admin }: { id: string; admin: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState<InquiryDetail | null>(null);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [posting, setPosting] = useState(false);

  const base = admin ? '/admin/inquiries' : '/shop/inquiries';

  const load = useCallback(async () => {
    try {
      const d = await get<InquiryDetail>(`${base}/${id}`);
      setQ(d);
      setError('');
    } catch (e) {
      setQ(null);
      setError(errMsg(e));
    }
  }, [base, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitReply = async () => {
    const body = reply.trim();
    if (!body) {
      toast('답글을 입력하세요');
      return;
    }
    setPosting(true);
    try {
      const d = await post<InquiryDetail>(`${base}/${id}/replies`, { body });
      setQ(d);
      setReply('');
      toast('답글을 등록했어요');
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setPosting(false);
    }
  };

  const resolve = async () => {
    try {
      const d = await post<InquiryDetail>(`/shop/inquiries/${id}/resolve`);
      setQ(d);
      toast('해결됨으로 표시했어요');
    } catch (e) {
      toast(errMsg(e));
    }
  };

  return (
    <>
      <PageHead title={admin ? '고객문의 상세' : '문의 상세'} desc="Q/A 답글 스레드" />
      <p>
        <button className="ghost act" onClick={() => router.back()}>
          ← 목록으로
        </button>
      </p>
      {!q ? (
        <div className="box">{error || '문의를 불러오는 중...'}</div>
      ) : (
        <div className="box">
          <div className="inq-profile">
            <span className="avatar" style={{ fontSize: 28, filter: 'grayscale(1) brightness(0)' }}>
              👤
            </span>
            <div>
              <b>{q.customer}</b> ({q.uid})<br />
              <span style={{ color: '#888', fontSize: 13 }}>
                {q.phone || '-'} · {q.date} · <StatusBadge status={q.status} />
              </span>
            </div>
          </div>
          <h3>{q.title}</h3>
          <p>
            <b>Q.</b> {q.body}
          </p>
          <div className="inq-thread">
            {q.replies.map((r) => (
              <p key={r.id}>
                <b>{r.who}</b> <span style={{ color: '#888', fontSize: 13 }}>{r.date}</span>
                <br />
                {r.body}
              </p>
            ))}
          </div>
          {q.resolved ? (
            <p className="muted">해결됨 처리된 문의에는 더 이상 답글을 달 수 없어요.</p>
          ) : (
            <div className="req-line">
              <input
                id="qaIn"
                placeholder="답글 입력"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void submitReply();
                }}
              />
              <button className="act" onClick={() => void submitReply()} disabled={posting}>
                답글 달기
              </button>
              {!admin ? (
                <button className="ghost act" onClick={() => void resolve()}>
                  해결됨
                </button>
              ) : null}
            </div>
          )}
        </div>
      )}
    </>
  );
}

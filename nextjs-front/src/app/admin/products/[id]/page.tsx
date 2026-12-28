'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { del, errMsg, get, patch } from '@/lib/api';
import { assetUrl } from '@/lib/config';
import { won } from '@/lib/format';
import { toast } from '@/lib/store';
import type {
  AdminProduct,
  AdminProductDetail,
  OpinionDto,
  PageResult,
  ReviewDto,
} from '@/lib/types';

const STATUSES = ['판매중', '중지', '취소'];
const PAGE_SIZE = 5;

export default function AdminProductDetailPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? '');
  const router = useRouter();
  const [detail, setDetail] = useState<AdminProductDetail | null>(null);
  const [error, setError] = useState('');
  const [activeImg, setActiveImg] = useState('');

  // 리뷰 댓글 / 의견 댓글: 5개씩 서버 페이징
  const [reviewPage, setReviewPage] = useState(1);
  const [opinionPage, setOpinionPage] = useState(1);
  const [reviewData, setReviewData] = useState<PageResult<ReviewDto> | null>(null);
  const [opinionData, setOpinionData] = useState<PageResult<OpinionDto> | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const d = await get<AdminProductDetail>(`/admin/products/${id}`);
      setDetail(d);
      setActiveImg((prev) => (d.product.images?.includes(prev) ? prev : d.product.images?.[0] || d.product.imageUrl));
      setError('');
    } catch (e) {
      setDetail(null);
      setError(errMsg(e));
    }
  }, [id]);

  const loadReviews = useCallback(
    async (page: number) => {
      try {
        const d = await get<PageResult<ReviewDto>>(`/admin/products/${id}/reviews?page=${page}&size=${PAGE_SIZE}`);
        setReviewData(d);
        if (d.page !== page) setReviewPage(d.page);
      } catch {
        // ignore list errors; detail error is shown separately
      }
    },
    [id],
  );

  const loadOpinions = useCallback(
    async (page: number) => {
      try {
        const d = await get<PageResult<OpinionDto>>(`/admin/products/${id}/opinions?page=${page}&size=${PAGE_SIZE}`);
        setOpinionData(d);
        if (d.page !== page) setOpinionPage(d.page);
      } catch {
        // ignore
      }
    },
    [id],
  );

  useEffect(() => {
    setActiveImg('');
    setReviewPage(1);
    setOpinionPage(1);
    setReviewData(null);
    setOpinionData(null);
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    void loadReviews(reviewPage);
  }, [reviewPage, loadReviews]);

  useEffect(() => {
    void loadOpinions(opinionPage);
  }, [opinionPage, loadOpinions]);

  const setStatus = async (status: string) => {
    if (!detail) return;
    try {
      const updated = await patch<AdminProduct>(`/admin/products/${detail.product.id}/status`, { status });
      setDetail((prev) => (prev ? { ...prev, product: updated } : prev));
      toast(`${updated.name} 상태를 "${status}"로 변경했어요`);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const removeProduct = async () => {
    if (!detail) return;
    if (!window.confirm('삭제할까요? (판매 취소 상태로 비활성화되고 기록은 보존됩니다)')) return;
    try {
      await del(`/admin/products/${detail.product.id}`);
      toast('삭제했어요');
      router.push('/admin/products');
    } catch (e) {
      toast(errMsg(e));
    }
  };

  if (error || !detail) {
    return (
      <>
        <PageHead title="상품" desc="상품 상세" />
        <p>
          <button className="ghost act" onClick={() => router.back()}>
            ← 목록으로
          </button>
        </p>
        <div className="box">{error || '상품을 불러오는 중...'}</div>
      </>
    );
  }

  const p = detail.product;
  const imgs = p.images && p.images.length ? p.images : [p.imageUrl];
  const reviews = reviewData?.content ?? [];
  const opinions = opinionData?.content ?? [];

  return (
    <>
      <PageHead title={p.name} desc="상품 상세" />
      <p>
        <button className="ghost act" onClick={() => router.back()}>
          ← 목록으로
        </button>
      </p>

      <div className="detail">
        <div>
          <div className="pimg">
            <img id="mainImg" src={assetUrl(activeImg || p.imageUrl)} alt={p.name} />
          </div>
          {imgs.length > 1 ? (
            <div className="thumbs">
              {imgs.map((src) => (
                <img key={src} src={assetUrl(src)} alt="" onClick={() => setActiveImg(src)} />
              ))}
            </div>
          ) : null}
        </div>
        <div>
          <span className="badge">오늘 출발</span>
          <h2 style={{ margin: '8px 0' }}>{p.name}</h2>
          <p>
            {p.brand} · {p.category} · 위치 {p.location || '-'} · <StatusBadge status={p.status} />
          </p>
          <p>
            ★ {p.rating} · 리뷰 {detail.reviewCount}개
          </p>
          <div className="price">{won(p.price)}</div>
          <p>
            재고 {p.stock}개 · 안전재고 {p.safetyStock}개
          </p>
          <p>
            판매량 {p.salesCount}개 · 공개 {p.publicYn ? '공개' : '비공개'}
          </p>
          <p>
            상태{' '}
            <select id="detailStatus" value={p.status} onChange={(e) => void setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>{' '}
            <button className="act" onClick={() => router.push(`/admin/products/${p.id}/edit`)}>
              수정
            </button>{' '}
            <button className="ghost act" onClick={() => void removeProduct()}>
              삭제
            </button>
          </p>
        </div>
      </div>

      <div className="box" style={{ marginTop: 10 }}>
        <h3>상품 상세</h3>
        <div className="detail-desc" dangerouslySetInnerHTML={{ __html: p.description || '' }} />
      </div>

      <div className="box" style={{ marginTop: 10 }}>
        <h3>리뷰 댓글 ({detail.reviewCount})</h3>
        <div className="comment-list">
          {reviews.length ? (
            reviews.map((r) => (
              <div className="comment-item" key={r.id}>
                <div className="comment-head">
                  <span className="comment-avatar">{(r.author || '?').slice(0, 1)}</span>
                  <b>{r.author || '고객'}</b>
                  <span style={{ color: '#f5a623' }}>{'★'.repeat(r.rating)}</span>
                  <span className="muted">{r.createdAt}</span>
                </div>
                <p className="comment-body">{r.body}</p>
              </div>
            ))
          ) : (
            <p className="muted">아직 리뷰 댓글이 없습니다.</p>
          )}
        </div>
        {reviewData && reviewData.total > 0 ? (
          <Pager page={reviewData.page} totalPages={reviewData.totalPages} onChange={setReviewPage} />
        ) : null}
      </div>

      <div className="box" style={{ marginTop: 10 }}>
        <h3>의견 댓글 ({detail.opinionCount})</h3>
        <div className="comment-list">
          {opinions.length ? (
            opinions.map((o) => (
              <div className="comment-item" key={o.id}>
                <div className="comment-head">
                  <span className="comment-avatar">{(o.author || '?').slice(0, 1)}</span>
                  <b>{o.author || '고객'}</b>
                  <span className="muted">{o.createdAt}</span>
                </div>
                <p className="comment-body">{o.body}</p>
              </div>
            ))
          ) : (
            <p className="muted">아직 의견 댓글이 없습니다.</p>
          )}
        </div>
        {opinionData && opinionData.total > 0 ? (
          <Pager page={opinionData.page} totalPages={opinionData.totalPages} onChange={setOpinionPage} />
        ) : null}
      </div>
    </>
  );
}

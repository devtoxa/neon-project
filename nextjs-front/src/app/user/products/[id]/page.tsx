'use client';

import { useParams, usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import BuyModal from '@/components/BuyModal';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { del, errMsg, get, post } from '@/lib/api';
import { assetUrl } from '@/lib/config';
import { won } from '@/lib/format';
import { toast, useAuthStore } from '@/lib/store';
import type { OpinionDto, PageResult, ProductDetail, PublicProduct, ReviewDto } from '@/lib/types';

const PAGE_SIZE = 5;

export default function UserProductDetailPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? '');
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);
  const isCustomer = authReady && !!user && user.role === 'USER';

  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState('');
  const [buyProduct, setBuyProduct] = useState<PublicProduct | null>(null);
  const [opinion, setOpinion] = useState('');
  const [posting, setPosting] = useState(false);

  // 리뷰 댓글 / 의견 댓글: 5개씩 서버 페이징
  const [reviewPage, setReviewPage] = useState(1);
  const [opinionPage, setOpinionPage] = useState(1);
  const [reviewData, setReviewData] = useState<PageResult<ReviewDto> | null>(null);
  const [opinionData, setOpinionData] = useState<PageResult<OpinionDto> | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const d = await get<ProductDetail>(`/shop/products/${id}`);
      setDetail(d);
      setError('');
      setActiveImg((prev) => (d.product.images?.includes(prev) ? prev : d.product.images?.[0] || d.product.imageUrl));
    } catch (e) {
      setDetail(null);
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadReviews = useCallback(
    async (page: number) => {
      if (!id) return;
      try {
        const d = await get<PageResult<ReviewDto>>(`/shop/products/${id}/reviews?page=${page}&size=${PAGE_SIZE}`);
        setReviewData(d);
        if (d.page !== page) setReviewPage(d.page);
      } catch {
        // list stays as-is; detail load already surfaces main errors
      }
    },
    [id],
  );

  const loadOpinions = useCallback(
    async (page: number) => {
      if (!id) return;
      try {
        const d = await get<PageResult<OpinionDto>>(`/shop/products/${id}/opinions?page=${page}&size=${PAGE_SIZE}`);
        setOpinionData(d);
        if (d.page !== page) setOpinionPage(d.page);
      } catch {
        // ignore
      }
    },
    [id],
  );

  useEffect(() => {
    setOpinion('');
    setActiveImg('');
    setReviewPage(1);
    setOpinionPage(1);
    if (authReady) void loadDetail();
  }, [loadDetail, authReady, user?.id]);

  useEffect(() => {
    if (authReady && id) void loadReviews(reviewPage);
  }, [authReady, id, user?.id, reviewPage, loadReviews]);

  useEffect(() => {
    if (authReady && id) void loadOpinions(opinionPage);
  }, [authReady, id, user?.id, opinionPage, loadOpinions]);

  const onBuy = (p: PublicProduct) => {
    if (!isCustomer) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setBuyProduct(p);
  };

  const addOpinion = async () => {
    if (!detail) return;
    const body = opinion.trim();
    if (!body) {
      toast('의견 내용을 입력하세요');
      return;
    }
    setPosting(true);
    try {
      await post(`/shop/products/${detail.product.id}/opinions`, { body });
      setOpinion('');
      toast('의견 댓글을 등록했어요');
      // 새 의견은 맨 위(1페이지)에 표시된다.
      if (opinionPage === 1) {
        await Promise.all([loadOpinions(1), loadDetail()]);
      } else {
        setOpinionPage(1);
        await loadDetail();
      }
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setPosting(false);
    }
  };

  const deleteOpinion = async (opinionId: number) => {
    if (!window.confirm('의견 댓글을 삭제할까요?')) return;
    try {
      await del(`/shop/opinions/${opinionId}`);
      toast('의견 댓글을 삭제했어요');
      await Promise.all([loadOpinions(opinionPage), loadDetail()]);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  if (loading && !detail) {
    return <div className="boot-loading">상품을 불러오는 중...</div>;
  }

  if (error || !detail) {
    return (
      <>
        <PageHead title="상품" />
        <p>
          <button className="ghost act" onClick={() => router.back()}>
            ← 목록으로
          </button>
        </p>
        <div className="box">{error || '상품을 찾지 못했어요'}</div>
      </>
    );
  }

  const p = detail.product;
  const reviews = reviewData?.content ?? [];
  const opinions = opinionData?.content ?? [];
  const imgs = p.images && p.images.length ? p.images : [p.imageUrl];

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
            {p.brand} · {p.category} · <StatusBadge status={p.status} />
          </p>
          <p>
            ★ {p.rating} · 리뷰 {detail.reviewCount}개
          </p>
          <div className="price">{won(p.price)}</div>
          {/* Customer screens only show current stock — never the safety stock value or warehouse location. */}
          <p>재고 {p.stock}개</p>
          <p>
            <button className="ghost act" onClick={() => onBuy(p)}>
              담기
            </button>{' '}
            <button className="act" onClick={() => onBuy(p)}>
              구매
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
        {isCustomer ? (
          <>
            <p>
              <textarea
                id="opinionBody"
                rows={2}
                style={{ width: '100%' }}
                placeholder="상품에 대한 의견을 남겨주세요 (다른 고객도 볼 수 있어요)"
                value={opinion}
                onChange={(e) => setOpinion(e.target.value)}
              />
            </p>
            <p style={{ margin: '4px 0 8px' }}>
              <button className="act small" onClick={() => void addOpinion()} disabled={posting}>
                의견 등록
              </button>
            </p>
          </>
        ) : null}
        <div className="comment-list">
          {opinions.length ? (
            opinions.map((o) => (
              <div className="comment-item" key={o.id}>
                <div className="comment-head">
                  <span className="comment-avatar">{(o.author || '?').slice(0, 1)}</span>
                  <b>{o.author || '고객'}</b>
                  <span className="muted">{o.createdAt}</span>
                  {isCustomer && o.mine ? (
                    <button className="ghost act small" onClick={() => void deleteOpinion(o.id)}>
                      삭제
                    </button>
                  ) : null}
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

      {detail.recommendations.length ? (
        <>
          <h3 className="rec-title">함께 보면 좋은 상품</h3>
          <div className="rec-grid">
            {detail.recommendations.map((rec) => (
              <div
                className="rec-card"
                key={rec.product.id}
                onClick={() => router.push(`/user/products/${rec.product.id}`)}
              >
                <div className="pimg">
                  <img src={assetUrl(rec.product.imageUrl)} alt="" />
                </div>
                <div className="pcard-title">{rec.product.name}</div>
                <div className="price" style={{ fontSize: 15 }}>
                  {won(rec.product.price)}
                </div>
                <div className="rec-reason">{rec.reason}</div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <BuyModal product={buyProduct} onClose={() => setBuyProduct(null)} />
    </>
  );
}

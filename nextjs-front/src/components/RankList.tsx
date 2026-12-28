'use client';

import { useRouter } from 'next/navigation';
import { assetUrl } from '@/lib/config';
import { won } from '@/lib/format';
import type { RankItem } from '@/lib/types';

/** TOP 10 seller ranking panel (sales count order; no rank change indicator). */
export default function RankList({
  category,
  ranks,
  hrefBase = '/user/products',
}: {
  category: string;
  ranks: RankItem[];
  hrefBase?: string;
}) {
  const router = useRouter();
  const max = ranks.length ? Math.max(1, ranks[0].product.salesCount) : 1;
  return (
    <>
      <div className="rank-head">
        <b>{category} 상품 순위</b>
        <span className="rank-top">TOP {ranks.length}</span>
      </div>
      {ranks.length ? (
        <ol className="rank-list">
          {ranks.map((r) => (
            <li
              key={r.product.id}
              title={r.product.name}
              onClick={() => router.push(`${hrefBase}/${r.product.id}`)}
            >
              <span className="rank-no">{r.rank}</span>
              <span className="rank-thumb">
                <img src={assetUrl(r.product.imageUrl)} alt="" />
              </span>
              <span className="rank-info">
                <span className="rank-name">{r.product.name}</span>
                <span className="rank-meta">
                  <b className="rank-price">{won(r.product.price)}</b> · 판매 {r.product.salesCount}개
                </span>
                <span className="rank-bar">
                  <i style={{ width: `${Math.max(8, Math.round((r.product.salesCount / max) * 100))}%` }} />
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="muted">상품이 없어요</div>
      )}
    </>
  );
}

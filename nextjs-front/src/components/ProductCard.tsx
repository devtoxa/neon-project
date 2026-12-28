'use client';

import { useRouter } from 'next/navigation';
import { assetUrl } from '@/lib/config';
import { won } from '@/lib/format';
import type { PublicProduct } from '@/lib/types';

export default function ProductCard({
  product,
  onBuy,
  hrefBase = '/user/products',
}: {
  product: PublicProduct;
  onBuy?: (product: PublicProduct) => void;
  hrefBase?: string;
}) {
  const router = useRouter();
  return (
    <div className="pcard" onClick={() => router.push(`${hrefBase}/${product.id}`)}>
      <div className="pimg">
        <img src={assetUrl(product.imageUrl)} alt="" />
      </div>
      <div className="pcard-title">{product.name}</div>
      <div className="pcard-brand">
        {product.brand} · {product.category}
      </div>
      <div className="price">{won(product.price)}</div>
      <span>★ {product.rating}</span>
      {onBuy ? (
        <div className="pact" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="act small" onClick={() => onBuy(product)}>
            담기
          </button>
          <button type="button" className="ghost act small" onClick={() => onBuy(product)}>
            구매
          </button>
        </div>
      ) : null}
    </div>
  );
}

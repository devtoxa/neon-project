'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { assetUrl } from '@/lib/config';
import { won } from '@/lib/format';
import { cartQty, toast, useCartStore } from '@/lib/store';
import type { PublicProduct } from '@/lib/types';
import Modal from './Modal';

/** Purchase modal: product info, quantity (−/+/input, total updates), 담기 / 구매(장바구니로 이동) / 취소. */
export default function BuyModal({
  product,
  onClose,
}: {
  product: PublicProduct | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [product?.id]);

  if (!product) return null;
  const max = Math.max(1, product.stock);
  const clamped = Math.max(1, Math.min(Number.isFinite(qty) ? qty : 1, max));

  const step = (d: number) => setQty((q) => Math.max(1, Math.min((Number.isFinite(q) ? q : 1) + d, max)));

  const add = (goCart: boolean) => {
    const q = clamped;
    const cart = useCartStore.getState().items;
    const current = cart.find((i) => i.productId === product.id)?.qty || 0;
    if (current + q > product.stock) {
      toast(`재고보다 많이 담을 수 없어요 (재고 ${product.stock}개)`);
      return;
    }
    useCartStore.getState().addItem(product.id, q);
    toast(`장바구니에 담았어요 (${cartQty(useCartStore.getState().items)}개)`);
    onClose();
    if (goCart) router.push('/user/cart');
  };

  return (
    <Modal open onClose={onClose}>
      <div className="buy-modal">
        <h3 style={{ margin: '0 0 10px' }}>{product.name}</h3>
        <div className="buy-prod">
          <img src={assetUrl(product.imageUrl)} alt="" />
          <div>
            <div className="muted">
              {product.brand} · {product.category} · 재고 {product.stock}개
            </div>
            <div className="price">{won(product.price)}</div>
          </div>
        </div>
        <div className="buy-qty">
          <span>수량</span>
          <button type="button" className="ghost act small" onClick={() => step(-1)}>
            −
          </button>
          <input
            id="buyQty"
            type="number"
            min={1}
            max={max}
            value={qty}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              setQty(Number.isNaN(v) ? 1 : v);
            }}
            onBlur={() => setQty(clamped)}
          />
          <button type="button" className="ghost act small" onClick={() => step(1)}>
            +
          </button>
          <span className="buy-total">
            합계 <b id="buyTotal">{won(product.price * clamped)}</b>
          </span>
        </div>
        <div className="buy-actions">
          <button type="button" className="ghost act" onClick={onClose}>
            취소
          </button>
          <button type="button" className="act" onClick={() => add(false)}>
            담기
          </button>
          <button type="button" className="ghost act" onClick={() => add(true)}>
            구매
          </button>
        </div>
      </div>
    </Modal>
  );
}

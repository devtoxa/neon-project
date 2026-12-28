'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import PageHead from '@/components/PageHead';
import RequireUser from '@/components/RequireUser';
import { errMsg, get, post } from '@/lib/api';
import { assetUrl } from '@/lib/config';
import { won } from '@/lib/format';
import { toast, useCartStore } from '@/lib/store';
import type { OrderDto, ProductDetail, PublicProduct } from '@/lib/types';

function CartInner() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const setQty = useCartStore((s) => s.setQty);
  const removeItem = useCartStore((s) => s.removeItem);
  const removeMany = useCartStore((s) => s.removeMany);
  const clear = useCartStore((s) => s.clear);

  const [products, setProducts] = useState<Record<number, PublicProduct>>({});
  const [selected, setSelected] = useState<number[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const idsSig = items
    .map((i) => i.productId)
    .sort((a, b) => a - b)
    .join(',');

  // Load fresh price/stock for cart items; unavailable products are removed automatically.
  useEffect(() => {
    if (!idsSig) {
      setProducts({});
      return;
    }
    let alive = true;
    const ids = idsSig.split(',').map(Number);
    Promise.all(
      ids.map(async (pid) => {
        try {
          // /shop/products/{id} returns a detail object ({ product, reviews, opinions, recommendations }).
          const detail = await get<ProductDetail>(`/shop/products/${pid}`);
          const p = detail.product;
          if (!p || typeof p.price !== 'number' || p.id == null) return [pid, null] as const;
          return [pid, p] as const;
        } catch {
          return [pid, null] as const;
        }
      }),
    ).then((rows) => {
      if (!alive) return;
      const map: Record<number, PublicProduct> = {};
      const missing: number[] = [];
      rows.forEach(([pid, p]) => {
        if (p) map[pid] = p;
        else missing.push(pid);
      });
      setProducts(map);
      if (missing.length) {
        missing.forEach((pid) => removeItem(pid));
        toast('판매가 중지된 상품을 장바구니에서 삭제했어요');
      }
    });
    return () => {
      alive = false;
    };
  }, [idsSig, removeItem]);

  useEffect(() => {
    if (!items.length) setSelected(null);
  }, [items.length]);

  if (!items.length) {
    return (
      <>
        <PageHead title="장바구니" desc="담은 상품을 한 번에 주문해요" />
        <div className="box">장바구니가 비어있어요</div>
        <p>
          <button className="act" onClick={() => router.push('/user/home')}>
            상품 보러가기
          </button>
        </p>
      </>
    );
  }

  if (!items.every((it) => products[it.productId])) {
    return (
      <>
        <PageHead title="장바구니" desc="담은 상품을 한 번에 주문해요" />
        <div className="boot-loading">장바구니를 확인하는 중...</div>
      </>
    );
  }

  const selectedIds = selected === null ? items.map((i) => i.productId) : selected.filter((id) => items.some((i) => i.productId === id));
  const selSet = new Set(selectedIds);
  const allSel = items.length > 0 && selectedIds.length === items.length;
  const someSel = selectedIds.length > 0 && !allSel;

  const toggle = (pid: number, on: boolean) => {
    const next = new Set(selectedIds);
    if (on) next.add(pid);
    else next.delete(pid);
    setSelected(items.filter((i) => next.has(i.productId)).map((i) => i.productId));
  };

  const toggleAll = (on: boolean) => {
    setSelected(on ? items.map((i) => i.productId) : []);
  };

  const changeQty = (pid: number, delta: number) => {
    const p = products[pid];
    const it = items.find((i) => i.productId === pid);
    if (!p || !it) return;
    const q = it.qty + delta;
    if (q > p.stock) {
      toast('재고보다 많이 담을 수 없어요');
      return;
    }
    setQty(pid, Math.max(1, q));
  };

  const remove = (pid: number) => {
    removeItem(pid);
    if (selected !== null) setSelected(selected.filter((x) => x !== pid));
  };

  const total = items.reduce((sum, it) => {
    const p = products[it.productId];
    return sum + (p && selSet.has(it.productId) ? p.price * it.qty : 0);
  }, 0);

  const checkout = async () => {
    const chosen = items.filter((it) => selSet.has(it.productId));
    if (!chosen.length) {
      toast('구매할 상품을 선택하세요');
      return;
    }
    for (const it of chosen) {
      const p = products[it.productId];
      if (!p || p.stock < it.qty) {
        toast(`${p ? p.name : '상품'} 재고가 부족해요`);
        return;
      }
    }
    setSubmitting(true);
    try {
      await post<OrderDto>('/shop/orders', {
        items: chosen.map((it) => ({ productId: it.productId, qty: it.qty })),
      });
      removeMany(chosen.map((it) => it.productId));
      setSelected(null);
      toast('주문이 접수됐어요 (데모 결제)');
      router.push('/user/orders');
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHead title="장바구니" desc="담은 상품을 한 번에 주문해요" />
      <table>
        <thead>
          <tr>
            <th>
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  id="cartAll"
                  className="cart-check"
                  ref={(el) => {
                    if (el) el.indeterminate = someSel;
                  }}
                  checked={allSel}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
                상품
              </label>
            </th>
            <th>단가</th>
            <th>수량</th>
            <th>금액</th>
            <th>관리</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => {
            const p = products[it.productId];
            return (
              <tr key={it.productId}>
                <td>
                  <input
                    type="checkbox"
                    className="cart-check"
                    checked={selSet.has(it.productId)}
                    onChange={(e) => toggle(it.productId, e.target.checked)}
                  />{' '}
                  <img
                    src={assetUrl(p.imageUrl)}
                    alt=""
                    style={{ width: 52, height: 40, objectFit: 'cover', verticalAlign: 'middle', cursor: 'pointer' }}
                    onClick={() => router.push(`/user/products/${p.id}`)}
                  />{' '}
                  <span style={{ cursor: 'pointer' }} onClick={() => router.push(`/user/products/${p.id}`)}>
                    {p.name}
                  </span>
                </td>
                <td>{won(p.price)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="ghost act small" onClick={() => changeQty(p.id, -1)}>
                    −
                  </button>{' '}
                  {it.qty}{' '}
                  <button className="ghost act small" onClick={() => changeQty(p.id, 1)}>
                    +
                  </button>
                </td>
                <td>{won(p.price * it.qty)}</td>
                <td>
                  <button className="ghost act small" onClick={() => remove(p.id)}>
                    삭제
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p style={{ textAlign: 'right' }}>
        <b>선택 합계 {won(total)}</b>{' '}
        <span className="muted">
          ({selectedIds.length} / {items.length}개 선택)
        </span>
      </p>
      <p style={{ textAlign: 'right' }}>
        <button
          className="ghost act"
          onClick={() => {
            clear();
            setSelected(null);
          }}
        >
          비우기
        </button>{' '}
        <button className="act" onClick={() => void checkout()} disabled={submitting}>
          선택 주문 확정 (데모 결제)
        </button>
      </p>
    </>
  );
}

export default function CartPage() {
  return (
    <RequireUser>
      <CartInner />
    </RequireUser>
  );
}

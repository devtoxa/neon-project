'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import BuyModal from '@/components/BuyModal';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import ProductCard from '@/components/ProductCard';
import { errMsg, get } from '@/lib/api';
import { toast, useAuthStore } from '@/lib/store';
import type { PageResult, PublicProduct } from '@/lib/types';

function SearchInner() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const q = (sp.get('q') || '').trim();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);

  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageResult<PublicProduct> | null>(null);
  const [loading, setLoading] = useState(false);
  const [buyProduct, setBuyProduct] = useState<PublicProduct | null>(null);

  useEffect(() => {
    setPage(1);
  }, [q]);

  useEffect(() => {
    if (!q) {
      setData(null);
      return;
    }
    let alive = true;
    setLoading(true);
    get<PageResult<PublicProduct>>(`/shop/products?q=${encodeURIComponent(q)}&page=${page}&size=5`)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setLoading(false);
      })
      .catch((e) => {
        if (!alive) return;
        toast(errMsg(e));
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [q, page]);

  const onBuy = (p: PublicProduct) => {
    if (!authReady) return;
    if (!user || user.role !== 'USER') {
      router.push(`/login?next=${encodeURIComponent(pathname + (q ? `?q=${encodeURIComponent(q)}` : ''))}`);
      return;
    }
    setBuyProduct(p);
  };

  const list = q ? data?.content ?? [] : [];

  return (
    <>
      <PageHead title="검색" desc="전체 상품에서 검색 결과를 보여줘요" />
      <div className="toolbar">
        <b>{q ? `“${q}” 검색 결과` : '상품 검색'}</b>
        <span className="muted">{data?.total ?? 0}개</span>
      </div>
      {loading && !data ? (
        <div className="boot-loading">검색 중...</div>
      ) : list.length ? (
        <>
          <div className="pgrid">
            {list.map((p) => (
              <ProductCard key={p.id} product={p} onBuy={onBuy} />
            ))}
          </div>
          <Pager page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} onChange={setPage} />
        </>
      ) : (
        <div className="box">{q ? '검색 결과가 없어요' : '상품명을 검색해 보세요'}</div>
      )}
      <BuyModal product={buyProduct} onClose={() => setBuyProduct(null)} />
    </>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="boot-loading">검색 중...</div>}>
      <SearchInner />
    </Suspense>
  );
}

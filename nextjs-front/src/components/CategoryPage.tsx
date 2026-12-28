'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { errMsg, get } from '@/lib/api';
import { toast, useAuthStore } from '@/lib/store';
import type { CategoryRanking, PageResult, PublicProduct, RankItem } from '@/lib/types';
import BuyModal from './BuyModal';
import PageHead from './PageHead';
import { Pager } from './Pagination';
import ProductCard from './ProductCard';
import RankList from './RankList';

const DESCS: Record<string, string> = {
  전기: '차단기·콘센트·스위치·전선 등 전기 용품',
  조명: '전구·실링라이트·다운라이트·방수등 등 조명 용품',
  철물: '나사·볼트·케이블타이·경첩 등 철물 용품',
};

/** Category listing: 8 products per page + TOP 10 ranking panel on the right. */
export default function CategoryPage({ category }: { category: '전기' | '조명' | '철물' }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);

  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageResult<PublicProduct> | null>(null);
  const [ranks, setRanks] = useState<RankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [buyProduct, setBuyProduct] = useState<PublicProduct | null>(null);

  useEffect(() => {
    setPage(1);
  }, [category]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    get<PageResult<PublicProduct>>(
      `/shop/products?category=${encodeURIComponent(category)}&page=${page}&size=8`,
    )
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
  }, [category, page]);

  useEffect(() => {
    let alive = true;
    get<CategoryRanking>(`/shop/rankings?category=${encodeURIComponent(category)}`)
      .then((r) => {
        if (alive) setRanks(r.ranks);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [category]);

  const onBuy = (p: PublicProduct) => {
    if (!authReady) return;
    if (!user || user.role !== 'USER') {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setBuyProduct(p);
  };

  const list = data?.content ?? [];

  return (
    <>
      <PageHead title={category} desc={DESCS[category]} />
      <div className="cat-page">
        <div className="cat-main">
          {loading && !data ? (
            <div className="boot-loading">상품을 불러오는 중...</div>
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
            <div className="box">상품이 없어요</div>
          )}
        </div>
        <aside className="rank-panel">
          <RankList category={category} ranks={ranks} />
        </aside>
      </div>
      <BuyModal product={buyProduct} onClose={() => setBuyProduct(null)} />
    </>
  );
}

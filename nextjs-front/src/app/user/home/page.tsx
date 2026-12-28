'use client';

import { useEffect, useState } from 'react';
import RankList from '@/components/RankList';
import { errMsg, get } from '@/lib/api';
import { assetUrl } from '@/lib/config';
import { toast } from '@/lib/store';
import type { HomeCategoryCard } from '@/lib/types';

/**
 * User home overview: 4 category cards (전체 + 전기/조명/철물) in one row.
 * No page title/description text — each card shows image header, product/sales stats, and TOP 10 ranking.
 */
export default function UserHomePage() {
  const [cards, setCards] = useState<HomeCategoryCard[] | null>(null);

  useEffect(() => {
    let alive = true;
    get<HomeCategoryCard[]>('/shop/home')
      .then((d) => {
        if (alive) setCards(d);
      })
      .catch((e) => {
        if (alive) {
          toast(errMsg(e));
          setCards([]);
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  if (cards === null) {
    return <div className="boot-loading">불러오는 중...</div>;
  }
  if (!cards.length) {
    return <div className="box">상품이 없어요</div>;
  }

  const hasAll = cards.some((c) => c.all);
  let catOrder = 0;

  return (
    <div className="cat-row">
      {cards.map((cc) => {
        let badge = '전체';
        if (!cc.all) {
          catOrder += 1;
          badge = `판매 ${catOrder}위`;
        }
        return (
          <div className="cat-tile" key={cc.category}>
            <div
              className="cat-tile-img"
              style={{ backgroundImage: `url(${assetUrl(cc.image)})` }}
            >
              <div className="cat-tile-body">
                <span className="badge">{badge}</span>
                <h3>{cc.title}</h3>
                <p className="cat-stat">
                  상품수 : {cc.count}개 / 판매수 : {Number(cc.sales || 0).toLocaleString('ko-KR')}건
                </p>
              </div>
            </div>
            <div className="cat-rank">
              <RankList category={cc.category} ranks={cc.ranks} />
            </div>
          </div>
        );
      })}
      {hasAll ? null : null}
    </div>
  );
}

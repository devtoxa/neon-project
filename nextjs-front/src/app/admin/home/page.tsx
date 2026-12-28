'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import OrderActions from '@/components/OrderActions';
import PageHead from '@/components/PageHead';
import { MiniPager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get } from '@/lib/api';
import { shortOrderNo, won } from '@/lib/format';
import { toast, useAdminFlagsStore } from '@/lib/store';
import type { DashboardResponse } from '@/lib/types';

/** Admin home: 4 KPI cards + (최근 판매 / TOP5) and (발주 필요) panels with independent mini pagination. */
export default function AdminHomePage() {
  const router = useRouter();
  const [orderPage, setOrderPage] = useState(1);
  const [needPage, setNeedPage] = useState(1);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const autoOrderEnabled = useAdminFlagsStore((s) => s.autoOrderEnabled);

  const load = useCallback(
    async (op: number, np: number) => {
      try {
        const d = await get<DashboardResponse>(`/admin/stats/dashboard?page=${op}&needPage=${np}`);
        setData(d);
        if (d.recentOrders.page !== op) setOrderPage(d.recentOrders.page);
        if (d.needOrders.page !== np) setNeedPage(d.needOrders.page);
      } catch (e) {
        toast(errMsg(e));
      }
    },
    [],
  );

  useEffect(() => {
    void load(orderPage, needPage);
  }, [orderPage, needPage, load]);

  const reload = () => void load(orderPage, needPage);

  if (!data) {
    return (
      <>
        <PageHead title="홈" desc="오늘 매출과 할 일을 한눈에 봐요" />
        <div className="boot-loading">불러오는 중...</div>
      </>
    );
  }

  const recentSales = data.recentOrders.content;
  const needs = data.needOrders.content;

  return (
    <>
      <PageHead title="홈" desc="오늘 매출과 할 일을 한눈에 봐요" />

      <div className="cards dash-kpis">
        <div className="card kpi" style={{ cursor: 'pointer' }} onClick={() => router.push(`/admin/sales?date=${data.today}`)}>
          오늘 매출
          <br />
          <b>{won(data.todayTotal)}</b>
        </div>
        <div className="card kpi" style={{ cursor: 'pointer' }} onClick={() => router.push('/admin/sales')}>
          오늘 판매
          <br />
          <b>{data.todayCount}건</b>
        </div>
        <div
          className="card kpi"
          style={{ cursor: 'pointer' }}
          title={autoOrderEnabled === true ? '자동발주가 켜져 있어 발주 탭 대신 설정으로 이동합니다' : undefined}
          onClick={() => router.push(autoOrderEnabled === true ? '/admin/settings' : '/admin/orders')}
        >
          발주 필요
          <br />
          <b>{data.needOrderCount}종</b>
        </div>
        <div className="card kpi" style={{ cursor: 'pointer' }} onClick={() => router.push('/admin/inquiries')}>
          고객문의
          <br />
          <b>{data.waitingInquiryCount}건</b>
        </div>
      </div>

      <div className="dash-layout">
        <div className="dash-col">
          <div className="dash-card">
            <h3>
              최근 판매
              <button className="mini-link" onClick={() => router.push('/admin/sales')}>
                더보기
              </button>
            </h3>
            <div className="dash-body">
              {recentSales.length ? (
                <table>
                  <thead>
                    <tr>
                      <th>거래</th>
                      <th>상태</th>
                      <th>금액</th>
                      <th>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentSales.map((o) => (
                      <tr key={o.orderNo} title={o.orderNo}>
                        <td>{shortOrderNo(o.orderNo)}</td>
                        <td>
                          <StatusBadge status={o.state} />
                        </td>
                        <td>{won(o.total)}</td>
                        <td>
                          <OrderActions orderNo={o.orderNo} state={o.state} onChanged={reload} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted">판매 내역이 없어요</p>
              )}
            </div>
            <MiniPager page={orderPage} total={data.recentOrders.total} onChange={setOrderPage} />
          </div>

          <div className="dash-card">
            <h3>최근 판매 상품 TOP 5</h3>
            <div className="dash-body">
              <table>
                <colgroup>
                  <col style={{ width: 64 }} />
                  <col />
                  <col style={{ width: 110 }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>순위</th>
                    <th>상품</th>
                    <th>판매량</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topProducts.map((p, i) => (
                    <tr
                      key={p.id}
                      style={{ cursor: 'pointer' }}
                      title={p.name}
                      onClick={() => router.push(`/admin/products/${p.id}`)}
                    >
                      <td>{i + 1}</td>
                      <td>{p.name}</td>
                      <td>{p.salesCount}개</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="dash-card">
          <h3>
            발주 필요
            <button
              className="mini-link"
              onClick={() => router.push(autoOrderEnabled === true ? '/admin/settings' : '/admin/orders')}
            >
              {autoOrderEnabled === true ? '자동발주 ON' : '발주하기'}
            </button>
          </h3>
          <div className="dash-body">
            {needs.length ? (
              <table>
                <thead>
                  <tr>
                    <th>상품</th>
                    <th>구분</th>
                    <th>발주</th>
                  </tr>
                </thead>
                <tbody>
                  {needs.map((n) => (
                    <tr
                      key={n.productId}
                      style={{ cursor: 'pointer' }}
                      title={n.name}
                      onClick={() => router.push(`/admin/products/${n.productId}`)}
                    >
                      <td>{n.name}</td>
                      <td>
                        {n.lowStock ? <span className="low-badge">재고부족</span> : <StatusBadge status="수요예측부족" />}
                      </td>
                      <td>{n.recommendedQty}개</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">발주가 필요한 상품이 없어요.</p>
            )}
          </div>
          <MiniPager page={needPage} total={data.needOrders.total} onChange={setNeedPage} />
        </div>
      </div>
    </>
  );
}

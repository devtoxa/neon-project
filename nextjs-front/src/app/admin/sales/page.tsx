'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import OrderActions from '@/components/OrderActions';
import PageHead from '@/components/PageHead';
import { Pager } from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import { errMsg, get } from '@/lib/api';
import { ADMIN_ORDER_STATUSES, STATUS_TEXT_COLOR, pad2, statusClass, won, ymd } from '@/lib/format';
import { toast } from '@/lib/store';
import type { CalendarResponse, DayResponse, OrderDto, PageResult } from '@/lib/types';

const HOLIDAYS: Record<string, number> = {
  '1-1': 1, '3-1': 1, '5-5': 1, '6-6': 1, '8-15': 1, '10-3': 1, '10-9': 1, '12-25': 1,
};
const STATE_ORDER = [...ADMIN_ORDER_STATUSES, '취소'];

function SalesInner() {
  const sp = useSearchParams();
  const [now] = useState(() => new Date());
  const today = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());

  const [cal, setCal] = useState({ y: now.getFullYear(), m: now.getMonth() + 1 });
  const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [day, setDay] = useState<DayResponse | null>(null);
  const [orders, setOrders] = useState<PageResult<OrderDto> | null>(null);
  const [page, setPage] = useState(1);

  // KPI card shortcut: /admin/sales?date=YYYY-MM-DD
  useEffect(() => {
    const d = sp.get('date');
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setSelectedDate(d);
      setCal({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) });
    }
  }, [sp]);

  const loadCalendar = useCallback(async (y: number, m: number) => {
    try {
      setCalendar(await get<CalendarResponse>(`/admin/sales/calendar?year=${y}&month=${m}`));
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  const loadDay = useCallback(async (date: string) => {
    try {
      setDay(await get<DayResponse>(`/admin/sales/day?date=${encodeURIComponent(date)}`));
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  const loadOrders = useCallback(async (p: number) => {
    try {
      const d = await get<PageResult<OrderDto>>(`/admin/orders?page=${p}&size=5`);
      setOrders(d);
      if (d.page !== p) setPage(d.page);
    } catch (e) {
      toast(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void loadCalendar(cal.y, cal.m);
  }, [cal, loadCalendar]);

  useEffect(() => {
    if (selectedDate) void loadDay(selectedDate);
    else setDay(null);
  }, [selectedDate, loadDay]);

  useEffect(() => {
    if (!selectedDate) void loadOrders(page);
  }, [selectedDate, page, loadOrders]);

  const refreshAll = () => {
    void loadCalendar(cal.y, cal.m);
    if (selectedDate) void loadDay(selectedDate);
    else void loadOrders(page);
  };

  const moveMonth = (delta: number) => {
    setCal((prev) => {
      let m = prev.m + delta;
      let y = prev.y;
      if (m < 1) {
        m = 12;
        y -= 1;
      } else if (m > 12) {
        m = 1;
        y += 1;
      }
      return { y, m };
    });
  };

  const selectDay = (y: number, m: number, d: number) => {
    setSelectedDate(ymd(y, m, d));
    setDay(null);
  };

  const moveDay = (delta: number) => {
    if (!selectedDate) return;
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    setSelectedDate(ymd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()));
    setCal({ y: dt.getFullYear(), m: dt.getMonth() + 1 });
    setDay(null);
  };

  // ---- calendar cells (7 columns, fixed 118px height, compact status counts + revenue) ----
  const y = cal.y;
  const m = cal.m;
  const firstDow = new Date(y, m - 1, 1).getDay();
  const lastDay = new Date(y, m, 0).getDate();
  const dayMap = new Map((calendar?.days || []).map((d) => [d.date, d]));
  const cells: ReactNode[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(<div key={`blank-${i}`} />);
  for (let d = 1; d <= lastDay; d++) {
    const ds = ymd(y, m, d);
    const dow = new Date(y, m - 1, d).getDay();
    const info = dayMap.get(ds);
    const color = dow === 0 || HOLIDAYS[`${m}-${d}`] ? '#cb1400' : dow === 6 ? '#0051c7' : '#111';
    const style: CSSProperties = {};
    if (ds === today) style.border = '2px solid #111';
    if (ds === selectedDate) {
      style.outline = '2px solid #e8710a';
      style.outlineOffset = -2;
    }
    const counts = info?.stateCounts || {};
    const states = [...STATE_ORDER.filter((s) => counts[s]), ...Object.keys(counts).filter((s) => !STATE_ORDER.includes(s))];
    cells.push(
      <div key={ds} className="day" style={style} onClick={() => selectDay(y, m, d)}>
        <b style={{ color }}>{d}</b>
        {states.length ? (
          <div className="day-sts">
            {states.map((st, i) => (
              <span key={st}>
                {i > 0 ? <span className="sep">|</span> : null}
                <span style={{ color: STATUS_TEXT_COLOR[statusClass(st)] || '#333' }}>
                  {st.replace(/ /g, '')} {counts[st]}
                </span>
              </span>
            ))}
          </div>
        ) : null}
        {info && info.count > 0 ? <div className="sum">매출 {won(info.total)}</div> : null}
      </div>,
    );
  }

  const isDay = !!selectedDate;
  const dayEntries = day?.entries ?? [];
  const orderList = orders?.content ?? [];

  return (
    <>
      <PageHead title="판매" desc="팔린 내역과 매출을 달력으로 확인해요" />

      <div style={{ display: 'flex', alignItems: 'center', margin: '4px 0 8px' }}>
        <button className="act small" onClick={() => moveMonth(-1)}>
          ← 이전 월
        </button>
        <h3 style={{ flex: 1, textAlign: 'center', margin: 0 }}>
          {y}년 {m}월
        </h3>
        <button className="act small" onClick={() => moveMonth(1)}>
          다음 월 →
        </button>
      </div>

      <div className="cal">
        {['일', '월', '화', '수', '목', '금', '토'].map((w, i) => (
          <div key={w} className="dow" style={{ color: i === 0 ? '#cb1400' : i === 6 ? '#0051c7' : '#111' }}>
            {w}
          </div>
        ))}
        {cells}
      </div>

      <div className="box" style={{ marginTop: 10 }}>
        {isDay ? (
          <>
            <h3 style={{ margin: '0 0 6px' }}>
              판매 관리{' '}
              <span className="muted" style={{ fontSize: 12 }}>
                {selectedDate} · 판매 {day?.count ?? 0}건 · 매출 {won(day?.total ?? 0)}
              </span>
            </h3>
            {!day ? (
              <p className="muted">불러오는 중...</p>
            ) : dayEntries.length ? (
              <table>
                <thead>
                  <tr>
                    <th>거래번호</th>
                    <th>시간</th>
                    <th>상품</th>
                    <th>금액</th>
                    <th>상태</th>
                    <th>관리</th>
                  </tr>
                </thead>
                <tbody>
                  {dayEntries.map((e) => (
                    <tr key={e.orderNo}>
                      <td>{e.orderNo}</td>
                      <td>{e.time}</td>
                      <td>{e.items.map((it) => `${it.name} x${it.qty}`).join(', ')}</td>
                      <td>{won(e.total)}</td>
                      <td>
                        <StatusBadge status={e.state} />
                      </td>
                      <td>
                        {e.real ? (
                          e.state === '배송 완료' ? (
                            <span className="muted">배송 완료 · 매출 반영</span>
                          ) : (
                            <OrderActions orderNo={e.orderNo} state={e.state} showSelect onChanged={refreshAll} />
                          )
                        ) : (
                          <span className="muted">매출 반영</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">이 날짜에 판매 기록이 없어요.</p>
            )}
            <p style={{ marginTop: 8 }}>
              <button className="act" onClick={() => moveDay(-1)}>
                ← 이전 날짜
              </button>{' '}
              <button className="act" onClick={() => moveDay(1)}>
                다음 날짜 →
              </button>{' '}
              <button className="ghost act" onClick={() => setSelectedDate(null)}>
                뒤로
              </button>
            </p>
          </>
        ) : (
          <>
            <h3 style={{ margin: '0 0 6px' }}>
              판매 관리{' '}
              <span className="muted" style={{ fontSize: 12 }}>
                전체 주문 {orders?.total ?? 0}건 · 접수 → 준비 중 → 배송 중 → 배송 완료 / 환불요청 → 환불완료
              </span>
            </h3>
            {!orders ? (
              <p className="muted">불러오는 중...</p>
            ) : orderList.length ? (
              <>
                <table>
                  <thead>
                    <tr>
                      <th>거래번호</th>
                      <th>날짜</th>
                      <th>상품</th>
                      <th>금액</th>
                      <th>상태</th>
                      <th>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderList.map((o) => (
                      <tr key={o.orderNo}>
                        <td>{o.orderNo}</td>
                        <td>{o.date}</td>
                        <td>{o.items.map((it) => `${it.name} x${it.qty}`).join(', ')}</td>
                        <td>{won(o.total)}</td>
                        <td>
                          <StatusBadge status={o.state} />
                        </td>
                        <td>
                          <OrderActions orderNo={o.orderNo} state={o.state} showSelect onChanged={refreshAll} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pager page={orders.page} totalPages={orders.totalPages} onChange={setPage} />
              </>
            ) : (
              <p className="muted">주문이 없어요.</p>
            )}
          </>
        )}
      </div>
    </>
  );
}

export default function AdminSalesPage() {
  return (
    <Suspense fallback={<div className="boot-loading">불러오는 중...</div>}>
      <SalesInner />
    </Suspense>
  );
}

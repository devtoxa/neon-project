export const pad2 = (n: number) => String(n).padStart(2, '0');

export const won = (n?: number | null) => Math.round(Number(n || 0)).toLocaleString('ko-KR') + '원';

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

export const ymd = (y: number, m: number, d: number) => `${y}-${pad2(m)}-${pad2(d)}`;

export const shortOrderNo = (no: string) => String(no || '').replace(/^(판매|발주)-/, '').slice(4);

export const statusClass = (status: string): string => {
  const map: Record<string, string> = {
    '접수': 'blue',
    '준비 중': 'amber',
    '배송 중': 'purple',
    '배송 완료': 'green',
    '취소': 'gray',
    '환불요청': 'red',
    '환불완료': 'gray',
    '발주신청완료': 'blue',
    '신청완료': 'blue',
    '입고완료': 'green',
    '답변중': 'amber',
    '해결됨': 'green',
    '미발주': 'gray',
    '비공개': 'gray',
    '판매중': 'green',
    '중지': 'amber',
    '진행 중': 'green',
    '예정': 'amber',
    '종료': 'gray',
    '수요예측부족': 'orange',
    '활성': 'green',
    '비활성': 'gray',
  };
  return map[status] || 'blue';
};

export const STATUS_TEXT_COLOR: Record<string, string> = {
  blue: '#1f6feb',
  amber: '#b45309',
  green: '#1a7f37',
  red: '#cb1400',
  purple: '#6d28d9',
  gray: '#6b7280',
  teal: '#0f766e',
  orange: '#e8710a',
};

export const ADMIN_ORDER_STATUSES = ['접수', '준비 중', '배송 중', '배송 완료', '환불요청', '환불완료'];

export const formatPhoneInput = (raw: string): string => {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length <= 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7, 11)}`;
};

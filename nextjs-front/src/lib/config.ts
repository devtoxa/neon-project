export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8080').replace(/\/$/, '');
export const API_BASE = API_ORIGIN + '/api/v1';

/** Resolves image paths: uploads come from Spring (/api/v1/files/...), seed images from Next public (/images/...). */
export function assetUrl(u?: string | null): string {
  if (!u) return '';
  if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('http://') || u.startsWith('https://')) return u;
  if (u.startsWith('/api/')) return API_ORIGIN + u;
  return u;
}

export const CATEGORY_LABEL: Record<string, string> = {
  electrical: '전기',
  lighting: '조명',
  hardware: '철물',
};

export interface AdminMenu {
  label: string;
  caption: string;
  href: string;
  match: string;
}

export const ADMIN_MENUS: AdminMenu[] = [
  { label: '홈', caption: '오늘 매출과 할 일', href: '/admin/home', match: '/admin/home' },
  { label: '판매', caption: '팔린 내역과 매출', href: '/admin/sales', match: '/admin/sales' },
  { label: '상품', caption: '팔고 있는 상품 관리', href: '/admin/products', match: '/admin/products' },
  { label: '재고', caption: '수량 확인과 직접 수정', href: '/admin/inventory', match: '/admin/inventory' },
  { label: '발주', caption: '재고·예측 부족 전체발주', href: '/admin/orders', match: '/admin/orders' },
  { label: '고객문의', caption: '고객 질문 답변', href: '/admin/inquiries', match: '/admin/inquiries' },
  { label: '설정', caption: '예측과 기본값', href: '/admin/settings', match: '/admin/settings' },
];

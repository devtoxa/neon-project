export type Role = 'OWNER' | 'STAFF' | 'USER';

export interface UserDto {
  id: number;
  username: string;
  nickname: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  role: Role;
  marketingAgree: boolean;
  joinedAt: string;
  profileImageId?: string | null;
  profileImageUrl?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserDto;
}

export interface PublicProduct {
  id: number;
  name: string;
  category: string;
  brand: string;
  price: number;
  stock: number;
  status: string;
  imageUrl: string;
  images: string[];
  rating: number;
  salesCount: number;
  likes: number;
  unit: string | null;
  description: string | null;
  modelName: string | null;
  spec: string | null;
}

export interface AdminProduct extends PublicProduct {
  location: string | null;
  safetyStock: number;
  supplier: string | null;
  leadTimeDays: number;
  publicYn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PageResult<T> {
  content: T[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
}

export interface ProductListResponse extends PageResult<AdminProduct> {
  publicCount: number;
  totalProducts: number;
}

export interface InventoryResponse extends PageResult<AdminProduct> {
  lowCount: number;
  totalProducts: number;
}

export interface RankItem {
  rank: number;
  product: PublicProduct;
}

export interface CategoryRanking {
  category: string;
  count: number;
  sales: number;
  ranks: RankItem[];
}

export interface HomeCategoryCard {
  category: string;
  title: string;
  sales: number;
  count: number;
  image: string;
  all: boolean;
  ranks: RankItem[];
}

export interface ReviewDto {
  id: number;
  productId: number;
  productName: string;
  productImage: string;
  rating: number;
  body: string;
  author: string;
  createdAt: string;
  mine: boolean;
}

export interface OpinionDto {
  id: number;
  productId: number;
  author: string;
  body: string;
  createdAt: string;
  mine: boolean;
}

export interface Recommendation {
  product: PublicProduct;
  reason: string;
  score: number;
}

export interface ProductDetail {
  product: PublicProduct;
  reviewCount: number;
  opinionCount: number;
  recommendations: Recommendation[];
}

export interface AdminProductDetail {
  product: AdminProduct;
  reviewCount: number;
  opinionCount: number;
}

export interface OrderItem {
  productId: number | null;
  name: string;
  qty: number;
  price: number;
  lineAmount: number;
}

export interface OrderDto {
  orderNo: string;
  date: string;
  time: string;
  state: string;
  uid: string;
  items: OrderItem[];
  total: number;
  doneDate: string | null;
  doneAt: string | null;
  source: string;
  demo: boolean;
}

export interface CalendarDay {
  date: string;
  day: number;
  count: number;
  total: number;
  stateCounts: Record<string, number>;
}

export interface CalendarResponse {
  year: number;
  month: number;
  days: CalendarDay[];
}

export interface DayEntry {
  orderNo: string;
  time: string;
  state: string;
  items: OrderItem[];
  total: number;
  real: boolean;
  demo: boolean;
}

export interface DayResponse {
  date: string;
  count: number;
  total: number;
  entries: DayEntry[];
}

export interface NeedItem {
  productId: number;
  name: string;
  category: string;
  stock: number;
  safetyStock: number;
  recommendedQty: number;
  lowStock: boolean;
  badge: string;
}

export interface CandidatePage {
  forecastEnabled: boolean;
  content: NeedItem[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
}

export interface DashboardResponse {
  today: string;
  todayCount: number;
  todayTotal: number;
  needOrderCount: number;
  waitingInquiryCount: number;
  recentOrders: PageResult<OrderDto>;
  topProducts: { id: number; name: string; salesCount: number }[];
  needOrders: PageResult<NeedItem>;
}

export interface SettingsDto {
  forecastEnabled: boolean;
  autoOrderEnabled: boolean;
  defaultSafetyStock: number;
  forecastHorizonDays: number;
  forecastDisplayDays: number;
  forecastAlpha: number;
  forecastWindow: number;
  forecastBacktestDays: number;
  memberCount: number;
}

export interface MemberDto {
  id: number;
  username: string;
  nickname: string;
  phone: string | null;
  address: string | null;
  joinedAt: string;
  active: boolean;
  status: string;
}

export interface InquirySummary {
  id: number;
  title: string;
  customer: string;
  uid: string;
  date: string;
  status: string;
}

export interface ReplyDto {
  id: number;
  who: string;
  body: string;
  date: string;
  admin: boolean;
}

export interface InquiryDetail {
  id: number;
  title: string;
  customer: string;
  uid: string;
  phone: string | null;
  date: string;
  status: string;
  body: string;
  replies: ReplyDto[];
  mine: boolean;
  resolved: boolean;
}

export interface MovementDto {
  id: number;
  productId: number;
  productName: string;
  type: string;
  qty: number;
  before: number;
  after: number;
  refNo: string;
  note: string;
  actor: string;
  datetime: string;
}

export interface PurchaseItemDto {
  productId: number | null;
  name: string;
  qty: number;
  price: number;
  lineAmount: number;
  isNew: boolean;
}

export interface PurchaseDto {
  purchaseNo: string;
  date: string;
  time: string;
  state: string;
  total: number;
  actor: string;
  items: PurchaseItemDto[];
}

export interface ForecastResult {
  productId: number;
  model: string;
  wape: number;
  daily: number;
  ma7: number;
  es7: number;
  m1: number;
  p1: number;
  m7: number;
  p7: number;
  m30: number;
  p30: number;
  forecast1: number;
  forecast7: number;
  forecast30: number;
  recommendedOrderQty: number;
  direction: string;
  maWape: number;
  esWape: number;
}

export interface OverviewItem {
  productId: number;
  name: string;
  category: string;
  stock: number;
  safetyStock: number;
  price: number;
  m30: number;
  m7: number;
  m1: number;
  p1: number;
  p7: number;
  p30: number;
  recommendedOrderQty: number;
  model: string;
  wape: number;
  direction: string;
  trend: number[];
  lowStock: boolean;
}

export interface OverviewResponse {
  forecastEnabled: boolean;
  today: string;
  source: string;
  products: OverviewItem[];
}

export interface ChatSource {
  title: string;
  section: string;
}

export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
  grounded: boolean;
  model: string;
}

export interface AvailabilityResponse {
  available: boolean;
  message: string;
}

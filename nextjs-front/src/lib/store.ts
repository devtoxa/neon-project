'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { API_BASE } from './config';
import type { AuthResponse, UserDto } from './types';

async function errorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.message === 'string') return data.message;
  } catch {
    // ignore
  }
  return `요청을 처리하지 못했어요 (${res.status})`;
}

// ----------------------------------------------------------------- auth

let refreshPromise: Promise<boolean> | null = null;

interface AuthState {
  user: UserDto | null;
  accessToken: string | null;
  authReady: boolean;
  setSession: (a: AuthResponse) => void;
  refreshSession: () => Promise<boolean>;
  login: (username: string, password: string) => Promise<UserDto>;
  signup: (payload: Record<string, unknown>) => Promise<UserDto>;
  logout: () => Promise<void>;
  updateUser: (u: UserDto) => void;
}

/**
 * Access token lives only in memory (never localStorage). The refresh token is an httpOnly cookie
 * managed by Spring (Path=/api/v1/auth), so a page reload restores the session via refreshSession().
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  authReady: false,
  setSession: (a) => set({ user: a.user, accessToken: a.accessToken, authReady: true }),
  refreshSession: async () => {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' });
        if (!res.ok) {
          set({ user: null, accessToken: null, authReady: true });
          return false;
        }
        const data = (await res.json()) as AuthResponse;
        set({ user: data.user, accessToken: data.accessToken, authReady: true });
        return true;
      } catch {
        set({ user: null, accessToken: null, authReady: true });
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  },
  login: async (username, password) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) throw new Error(await errorMessage(res));
    const data = (await res.json()) as AuthResponse;
    set({ user: data.user, accessToken: data.accessToken, authReady: true });
    return data.user;
  },
  signup: async (payload) => {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await errorMessage(res));
    const data = (await res.json()) as AuthResponse;
    set({ user: data.user, accessToken: data.accessToken, authReady: true });
    return data.user;
  },
  logout: async () => {
    try {
      await fetch(`${API_BASE}/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {
      // ignore network errors on logout
    }
    set({ user: null, accessToken: null, authReady: true });
  },
  updateUser: (u) => set({ user: u }),
}));

// ----------------------------------------------------------------- cart (client-side, like the prototype)

export interface CartItem {
  productId: number;
  qty: number;
}

interface CartState {
  items: CartItem[];
  addItem: (productId: number, qty: number) => void;
  setQty: (productId: number, qty: number) => void;
  removeItem: (productId: number) => void;
  removeMany: (productIds: number[]) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (productId, qty) =>
        set((s) => {
          const existing = s.items.find((i) => i.productId === productId);
          if (existing) {
            return {
              items: s.items.map((i) => (i.productId === productId ? { ...i, qty: i.qty + qty } : i)),
            };
          }
          return { items: [...s.items, { productId, qty }] };
        }),
      setQty: (productId, qty) =>
        set((s) => ({
          items: s.items.map((i) => (i.productId === productId ? { ...i, qty: Math.max(1, qty) } : i)),
        })),
      removeItem: (productId) => set((s) => ({ items: s.items.filter((i) => i.productId !== productId) })),
      removeMany: (productIds) =>
        set((s) => ({ items: s.items.filter((i) => !productIds.includes(i.productId)) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'neon-cart' },
  ),
);

export const cartQty = (items: CartItem[]) => items.reduce((s, i) => s + i.qty, 0);

// ----------------------------------------------------------------- ui (toast, chatbot panel)

interface UiState {
  toast: string | null;
  toastId: number;
  showToast: (msg: string) => void;
  clearToast: () => void;
  chatOpen: boolean;
  chatUnread: number;
  toggleChat: () => void;
  openChat: () => void;
  closeChat: () => void;
  markChatRead: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      toast: null,
      toastId: 0,
      showToast: (msg) => set({ toast: msg, toastId: get().toastId + 1 }),
      clearToast: () => set({ toast: null }),
      chatOpen: false,
      chatUnread: 1,
      toggleChat: () => {
        const next = !get().chatOpen;
        set({ chatOpen: next, ...(next ? { chatUnread: 0 } : {}) });
      },
      openChat: () => set({ chatOpen: true, chatUnread: 0 }),
      closeChat: () => set({ chatOpen: false }),
      markChatRead: () => set({ chatUnread: 0 }),
    }),
    {
      name: 'neon-ui',
      partialize: (s) => ({ chatUnread: s.chatUnread }) as UiState,
    },
  ),
);

export const toast = (msg: string) => useUiStore.getState().showToast(msg);

// --------------------------------------------- admin flags (자동발주 / 발주 추천 ON·OFF)

interface AdminFlagsState {
  /** null = 아직 설정을 불러오지 않음. true = 자동발주 ON → 관리자 발주 탭 잠금 */
  autoOrderEnabled: boolean | null;
  forecastEnabled: boolean | null;
  setFlags: (v: { autoOrderEnabled?: boolean | null; forecastEnabled?: boolean | null }) => void;
}

export const useAdminFlagsStore = create<AdminFlagsState>((set) => ({
  autoOrderEnabled: null,
  forecastEnabled: null,
  setFlags: (v) => set((s) => ({ ...s, ...v })),
}));

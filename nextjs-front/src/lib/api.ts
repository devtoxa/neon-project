import { API_BASE } from './config';
import { useAuthStore } from './store';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ApiOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  /** Set false to skip the automatic refresh + single retry (used by auth calls themselves). */
  retry?: boolean;
  signal?: AbortSignal;
}

/**
 * Single API entry point. The frontend only ever talks to Spring (:8080).
 * On 401 it refreshes the session once and retries the original request once.
 */
export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const doFetch = async (): Promise<Response> => {
    const headers: Record<string, string> = {};
    const token = useAuthStore.getState().accessToken;
    if (token) headers.Authorization = `Bearer ${token}`;
    let body: BodyInit | undefined;
    if (opts.formData) {
      body = opts.formData;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    return fetch(API_BASE + path, {
      method: opts.method || 'GET',
      headers,
      body,
      credentials: 'include',
      signal: opts.signal,
    });
  };

  let res = await doFetch();
  if (res.status === 401 && opts.retry !== false) {
    const refreshed = await useAuthStore.getState().refreshSession();
    if (refreshed) {
      res = await doFetch();
    }
  }

  if (!res.ok) {
    let code = 'ERROR';
    let message = `요청을 처리하지 못했어요 (${res.status})`;
    try {
      const data = await res.json();
      if (data && typeof data.message === 'string') {
        message = data.message;
        code = data.code || code;
      }
    } catch {
      // non-JSON body
    }
    throw new ApiError(res.status, code, message);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const errMsg = (e: unknown): string =>
  e instanceof Error ? e.message : '요청을 처리하지 못했어요';

export const get = <T,>(path: string, opts?: ApiOptions) => api<T>(path, opts);
export const post = <T,>(path: string, body?: unknown, opts?: ApiOptions) =>
  api<T>(path, { ...opts, method: 'POST', body });
export const patch = <T,>(path: string, body?: unknown, opts?: ApiOptions) =>
  api<T>(path, { ...opts, method: 'PATCH', body });
export const put = <T,>(path: string, body?: unknown, opts?: ApiOptions) =>
  api<T>(path, { ...opts, method: 'PUT', body });
export const del = <T,>(path: string, opts?: ApiOptions) =>
  api<T>(path, { ...opts, method: 'DELETE' });

// Small API client: keeps the access token in memory only (never localStorage)
// and silently renews it through the HttpOnly refresh cookie.
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  portal: 'Society Admin' | 'Member' | 'Super Admin';
  permissions: string[];
  mustChangePassword: boolean;
  society: { id: string; name: string; regNo: string; city?: string } | null;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const BASE = import.meta.env.VITE_API_URL || '/api';
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export const setAccessToken = (t: string | null) => {
  accessToken = t;
};

async function raw(path: string, init: RequestInit = {}, auth = true): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body) headers.set('Content-Type', 'application/json');
  if (auth && accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  return fetch(`${BASE}${path}`, { ...init, headers, credentials: 'include' });
}

async function parse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.code || 'ERROR', body?.error?.message || 'Request failed');
  }
  return body as T;
}

export async function refreshSession(): Promise<AuthUser | null> {
  try {
    const res = await raw('/auth/refresh', { method: 'POST' }, false);
    if (!res.ok) return null;
    const data = await res.json();
    accessToken = data.accessToken;
    return data.user as AuthUser;
  } catch {
    return null;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await raw(path, init);
  if (res.status === 401) {
    refreshing ??= refreshSession().then((u) => !!u).finally(() => { refreshing = null; });
    if (await refreshing) res = await raw(path, init);
  }
  return parse<T>(res);
}

export async function loginRequest(email: string, password: string, portal: string) {
  const res = await raw('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, portal }) }, false);
  const data = await parse<{ accessToken: string; user: AuthUser }>(res);
  accessToken = data.accessToken;
  return data.user;
}

export async function logoutRequest() {
  try {
    await raw('/auth/logout', { method: 'POST' }, false);
  } finally {
    accessToken = null;
  }
}

export async function forgotPasswordRequest(email: string) {
  const res = await raw('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }, false);
  return parse<{ message: string }>(res);
}

export async function resetPasswordRequest(token: string, newPassword: string) {
  const res = await raw('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) }, false);
  return parse<{ message: string }>(res);
}

// Downloads a protected file (e.g. the Excel report) and saves it using the name the server suggests.
export async function downloadProtectedFile(path: string, fallbackName: string) {
  let res = await raw(path);
  if (res.status === 401 && (await refreshSession())) res = await raw(path);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body?.error?.code || 'FILE', body?.error?.message || 'Could not download the file');
  }
  const match = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = match?.[1] || fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Fetches a protected file (needs the login header, so a plain link cannot be used) and opens it in a new tab.
export async function openProtectedFile(path: string) {
  let res = await raw(path);
  if (res.status === 401 && (await refreshSession())) res = await raw(path);
  if (!res.ok) throw new ApiError(res.status, 'FILE', 'Could not open the file');
  const url = URL.createObjectURL(await res.blob());
  window.open(url, '_blank', 'noopener');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

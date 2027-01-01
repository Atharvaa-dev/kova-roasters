import { isReady, waitForServer } from './startup';

export class ApiError extends Error {
  constructor(status, message, fieldErrors = null) {
    super(message || 'Request failed');
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const TOKEN_KEY = 'kova_auth_token_v1';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore storage errors */
  }
}

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export async function httpRequest(path, { method = 'GET', body, token, signal } = {}) {
  // Only reads may wait. Never queue or replay an order, login or booking.
  if (!isReady() && (method !== 'GET' || !(await waitForServer()))) {
    throw new ApiError(503, 'The demo server is starting or unavailable. Please try again shortly.');
  }
  const headers = { Accept: 'application/json' };
  const authToken = token !== undefined ? token : getStoredToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(0, 'Unable to reach the Kova Roasters server. Please check that the backend is running.');
  }

  if (res.status === 204) return null;
  if (res.ok && res.headers.get('content-type')?.includes('text/html')) {
    throw new ApiError(503, 'The demo server is starting. Please try again shortly.');
  }

  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('json')) {
    data = await res.json().catch(() => null);
  }

  if (!res.ok) {
    const message =
      data?.detail || data?.message || data?.title || `Request failed (${res.status})`;
    throw new ApiError(res.status, message, data?.errors || null);
  }

  return data;
}

export async function httpDownloadText(path) {
  const headers = {};
  const authToken = getStoredToken();
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers,
    credentials: 'include',
  });
  if (!res.ok) {
    throw new ApiError(res.status, `Download failed (${res.status})`);
  }
  return res.text();
}

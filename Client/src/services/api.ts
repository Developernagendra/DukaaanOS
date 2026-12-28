const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/v1`
  : '/api/v1';

export class ApiError extends Error {
  statusCode: number;
  errors?: any;

  constructor(message: string, statusCode: number, errors?: any) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

const inFlightGetRequests = new Map<string, Promise<any>>();

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('dukaanos_token');
  const activeShopId = localStorage.getItem('dukaanos_active_shop_id');
  const method = (options.method || 'GET').toUpperCase();

  // Safe in-flight GET deduplication (cleared immediately on settle, tenant/auth scoped, skipped with AbortSignal)
  const canDedupe = method === 'GET' && !options.signal;
  const dedupeKey = canDedupe
    ? `${token ? token.slice(-16) : 'anon'}:${activeShopId || ''}:${endpoint}`
    : '';
  if (canDedupe) {
    const existing = inFlightGetRequests.get(dedupeKey);
    if (existing) return existing as Promise<T>;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (activeShopId) {
    headers['x-shop-id'] = activeShopId;
  }

  const exec = (async (): Promise<T> => {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      credentials: 'include',
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
        // Clear stale local session flags on 401 unauthorized
        localStorage.removeItem('dukaanos_token');
        localStorage.removeItem('dukaanos_active_shop_id');
        localStorage.removeItem('dukaanos_has_session');
      }
      throw new ApiError(data.message || 'Request failed', response.status, data.errors);
    }

    return data.data;
  })();

  if (canDedupe) {
    inFlightGetRequests.set(dedupeKey, exec);
    exec.finally(() => {
      inFlightGetRequests.delete(dedupeKey);
    });
  }

  return exec;
}

export async function downloadReportCsv(endpoint: string, defaultFilename: string) {
  const token = localStorage.getItem('dukaanos_token');
  const activeShopId = localStorage.getItem('dukaanos_active_shop_id');

  const response = await fetch(`${API_BASE}${endpoint}`, {
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(activeShopId ? { 'x-shop-id': activeShopId } : {}),
    },
  });

  if (!response.ok) {
    throw new Error('CSV download failed');
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

const API_BASE = '/api/v1';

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

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('dukaanos_token');
  const activeShopId = localStorage.getItem('dukaanos_active_shop_id');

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

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
      // Clear token on 401 unauthorized
      localStorage.removeItem('dukaanos_token');
    }
    throw new ApiError(data.message || 'Request failed', response.status, data.errors);
  }

  return data.data;
}

export async function downloadReportCsv(endpoint: string, defaultFilename: string) {
  const token = localStorage.getItem('dukaanos_token');
  const activeShopId = localStorage.getItem('dukaanos_active_shop_id');

  const response = await fetch(`${API_BASE}${endpoint}`, {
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

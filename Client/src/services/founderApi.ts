const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/v1/founder`
  : '/api/v1/founder';

export const FOUNDER_TOKEN_KEY = 'dukaanos_founder_token';

export class FounderApiError extends Error {
  statusCode: number;
  errors?: any;

  constructor(message: string, statusCode: number, errors?: any) {
    super(message);
    this.name = 'FounderApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export async function founderApiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem(FOUNDER_TOKEN_KEY);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const method = (options.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 2 : 1;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(`${API_BASE}${endpoint}`, {
        credentials: 'include',
        ...options,
        headers,
      });
    } catch (networkErr: any) {
      lastError = new FounderApiError(
        'Cannot reach DukaanOS backend server. Please verify the server is running and retry.',
        0
      );
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      throw lastError;
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (
        response.status === 401 &&
        !endpoint.includes('/auth/login') &&
        !endpoint.includes('/setup-initial')
      ) {
        localStorage.removeItem(FOUNDER_TOKEN_KEY);
      }

      if ((response.status === 502 || response.status === 503 || response.status === 504) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }

      const fallbackMessage =
        response.status === 401
          ? 'Admin session expired or missing. Please log in again.'
          : response.status === 403
          ? 'Access denied: SuperAdmin privileges are required.'
          : response.status === 404
          ? `Requested admin API endpoint not found (${endpoint}).`
          : response.status >= 500
          ? 'Server is temporarily unavailable or restarting. Please click Retry.'
          : 'Founder request failed';

      throw new FounderApiError(data.message || fallbackMessage, response.status, data.errors);
    }

    return data.data;
  }

  throw lastError instanceof Error ? lastError : new FounderApiError('Founder request failed', 0);
}

/* ---------------- Types ---------------- */

export interface FounderUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  isSuperAdmin: boolean;
}

export interface KPICard {
  id: string;
  title: string;
  value: number;
  formattedValue: string;
  definition: string;
  filterPath: string;
  category: 'tenancy' | 'growth' | 'subscriptions' | 'revenue' | 'support';
  previousPeriodValue: number | null;
  change: number | null;
}

export interface DashboardOverview {
  metrics: {
    totalOwners?: number;
    totalShops: number;
    activeShops: number;
    inactiveShops?: number;
    newShopsToday?: number;
    newShopsThisMonth?: number;
    trialShops: number;
    payingShops?: number;
    activePayingShops: number;
    expiredSubscriptions?: number;
    suspendedShops: number;
    mrr: number;
    arrEstimate: number;
    grossCollections: number;
    totalPaymentsReceived?: number;
    netCollections: number;
    failedPaymentsCount: number;
    failedPayments?: number;
    openTicketsCount: number;
    pendingTickets?: number;
    recentAuditCount: number;
  };
  kpiCards?: KPICard[];
  platformStats?: {
    totalRegisteredShopOwners?: number;
    totalRegisteredShops: number;
    activeShops: number;
    inactiveShops?: number;
    suspendedShops: number;
    newShopsToday?: number;
    newShopsThisMonth?: number;
    trialShops: number;
    activePayingShops: number;
    expiredOrCancelled: number;
    totalUsers: number;
    totalActiveProducts: number;
    totalCompletedSales: number;
  };
  financialMetrics?: {
    monthlyRecurringRevenue: number;
    annualRecurringRevenue: number;
    grossCollected: number;
    refundedAmount: number;
    netRevenue: number;
    failedPaymentAttempts: number;
    failedPaymentAmount: number;
    paymentSuccessRate: number;
  };
  supportAndSecurity?: {
    openSupportTickets: number;
    totalAuditEvents: number;
  };
  recentShops: Array<{
    id: string;
    name: string;
    phone: string;
    email?: string;
    isSuspended: boolean;
    createdAt: string;
    subscription?: {
      status: string;
      planId?: { name: string };
      expiresAt?: string;
    };
  }>;
  recentTickets: Array<{
    id: string;
    ticketNumber: string;
    subject: string;
    priority: string;
    status: string;
    createdAt: string;
    shopId?: { name: string };
  }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entity: string;
    createdAt: string;
    userId?: { name: string; phone?: string };
  }>;
  subscriptionDistribution: Array<{
    _id: string;
    count: number;
  }>;
}

export interface ShopOwnerItem {
  id: string;
  name: string;
  phone: string;
  email: string;
  accountStatus: 'ACTIVE' | 'SUSPENDED';
  isSuspended: boolean;
  suspensionReason: string | null;
  suspendedAt: string | null;
  createdAt: string;
  lastActivity: string;
  shopsCount: number;
  shops: Array<{
    id: string;
    name: string;
    isSuspended: boolean;
  }>;
  subscription: {
    planCode: string;
    status: string;
    expiresAt: string | null;
  };
  totalPayments: number;
}

export interface OwnerDetailResponse {
  owner: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    isSuperAdmin: boolean;
    isSuspended: boolean;
    suspensionReason: string | null;
    suspendedAt: string | null;
    accountStatus: 'ACTIVE' | 'SUSPENDED';
    createdAt: string;
    updatedAt: string;
  };
  shops: Array<{
    id: string;
    name: string;
    phone: string;
    email: string | null;
    address: string | null;
    gstNumber: string | null;
    isSuspended: boolean;
    suspensionReason: string | null;
    createdAt: string;
    subscription: {
      planCode: string;
      status: string;
      expiresAt: string;
    } | null;
    stats: {
      totalProducts: number;
      totalSales: number;
      totalSalesRevenue: number;
      totalCustomers: number;
    };
  }>;
  subscriptions: Array<any>;
  payments: Array<{
    id: string;
    invoiceNumber: string;
    shopId: string;
    amount: number;
    status: string;
    paymentGateway: string;
    paidAt: string;
    createdAt: string;
  }>;
  tickets: Array<{
    id: string;
    ticketNumber: string;
    subject: string;
    priority: string;
    status: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entity: string;
    shopId: string;
    createdAt: string;
    details: any;
  }>;
}

export interface ActivityItem {
  id: string;
  action: string;
  category: 'registrations' | 'commerce' | 'subscriptions' | 'payments' | 'security' | 'support' | 'general';
  entity: string;
  entityId: string | null;
  shop: { id: string; name: string } | null;
  user: { id: string; name: string; phone: string | null; email: string | null } | null;
  details: any;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface PlatformActivityResponse {
  items: ActivityItem[];
  summary: {
    registrations: number;
    commerce: number;
    subscriptions: number;
    payments: number;
    security: number;
    support: number;
    totalTimeframeEvents: number;
  };
  timeframe: string;
  startDate: string;
  endDate: string;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ShopSummaryItem {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  gstNumber: string | null;
  isSuspended: boolean;
  suspensionReason: string | null;
  createdAt: string;
  subscription?: {
    status: string;
    billingCycle: string;
    planName: string;
    planCode: string;
    expiresAt: string | null;
  };
  stats: {
    totalProducts: number;
    totalSales: number;
    grossSalesRevenue: number;
    totalStaff: number;
  };
}

export interface SubscriptionPlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  trialDays: number;
  maxStaff: number;
  maxProducts: number;
  features: string[];
  isActive: boolean;
  displayOrder: number;
}

export interface ShopSubscriptionRecord {
  id: string;
  shopId: {
    _id: string;
    name: string;
    phone: string;
    email: string | null;
    isSuspended: boolean;
  };
  planId: {
    _id: string;
    name: string;
    code: string;
    monthlyPrice: number;
    annualPrice: number;
  };
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
  billingCycle: 'MONTHLY' | 'ANNUAL' | 'NONE';
  startsAt: string;
  expiresAt: string;
  cancelReason?: string;
}

export interface PlatformPaymentRecord {
  id: string;
  invoiceNumber: string;
  shopId: {
    _id: string;
    name: string;
    phone: string;
  };
  planId: {
    _id: string;
    name: string;
  };
  amount: number;
  currency: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'REFUNDED';
  paymentGateway: string;
  gatewayTransactionId?: string;
  paymentMethod: string;
  notes?: string;
  paidAt?: string;
  createdAt: string;
}

export interface GrowthAnalytics {
  monthlyRegistrations: Array<{ _id: string; count: number }>;
  revenueTrends: Array<{ _id: string; gross: number; count: number }>;
  activeShopsCount: number;
  payingShopsCount: number;
  cancelledShopsCount: number;
  churnRatePercent: number;
  conversionRatePercent: number;
  timeframe: string;
}

export interface SecurityAuditLog {
  id: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: any;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  userId?: {
    _id: string;
    name: string;
    phone?: string;
    email?: string;
  };
  shopId?: {
    _id: string;
    name: string;
  };
}

export interface SupportTicketMessage {
  id: string;
  senderUserId?: {
    _id: string;
    name: string;
    isSuperAdmin: boolean;
  };
  senderType: 'USER' | 'FOUNDER';
  message: string;
  isInternalNote: boolean;
  createdAt: string;
}

export interface SupportTicketDetail {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | 'CRITICAL';
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'WAITING_ON_SHOP' | 'RESOLVED' | 'CLOSED';
  shopId?: {
    _id: string;
    name: string;
    phone: string;
  };
  createdByUserId?: {
    _id: string;
    name: string;
    email?: string;
    phone?: string;
  };
  assignedToUserId?: {
    _id: string;
    name: string;
  };
  messages: SupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettingsData {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  maintenanceMode: boolean;
  defaultTrialDays: number;
  defaultCommissionRate?: number;
  platformFeeFixed?: number;
  featuredShopFee?: number;
  featuredProductFee?: number;
  customerMembershipFee?: number;
  paymentGatewayConfigured: boolean;
  paymentGatewayMode: string;
  supportedCurrencies: string[];
}

export async function getDashboardOverview(query?: { startDate?: string; endDate?: string }): Promise<DashboardOverview> {
  const q = new URLSearchParams(query as any).toString();
  return founderApiRequest<DashboardOverview>(`/dashboard/overview${q ? `?${q}` : ''}`);
}

export async function getShopOwners(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  plan?: string;
  startDate?: string;
  endDate?: string;
}): Promise<{ items: ShopOwnerItem[]; total: number; page: number; limit: number; totalPages: number }> {
  const cleanParams: Record<string, string> = {};
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        cleanParams[k] = String(v);
      }
    });
  }
  const q = new URLSearchParams(cleanParams).toString();
  return founderApiRequest(`/owners${q ? `?${q}` : ''}`);
}

export async function getShopOwnerDetail(ownerId: string): Promise<OwnerDetailResponse> {
  return founderApiRequest<OwnerDetailResponse>(`/owners/${ownerId}`);
}

export async function updateShopOwnerStatus(
  ownerId: string,
  data: { isSuspended: boolean; reason: string }
): Promise<{ id: string; name: string; isSuspended: boolean; message: string }> {
  return founderApiRequest(`/owners/${ownerId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function getPlatformActivityFeed(params?: {
  timeframe?: string;
  startDate?: string;
  endDate?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<PlatformActivityResponse> {
  const cleanParams: Record<string, string> = {};
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        cleanParams[k] = String(v);
      }
    });
  }
  const q = new URLSearchParams(cleanParams).toString();
  return founderApiRequest<PlatformActivityResponse>(`/activity${q ? `?${q}` : ''}`);
}

export interface SmsDeliveryLogItem {
  id: string;
  provider: 'msg91' | 'twilio';
  purpose: 'CUSTOMER_OTP' | 'REGISTRATION_OTP' | 'ADMIN_TEST';
  maskedPhone: string;
  status: 'SENT' | 'FAILED';
  providerMessageId: string | null;
  httpStatus: number | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface SmsDashboardData {
  activeProvider: 'msg91' | 'twilio';
  configured: boolean;
  missingVariables: string[];
  setupInstructions: string;
  providers: {
    msg91: {
      configured: boolean;
      authKeyMasked: string | null;
      templateIdMasked: string | null;
      flowIdMasked: string | null;
      senderId: string | null;
      missingVariables: string[];
    };
    twilio: {
      configured: boolean;
      accountSidMasked: string | null;
      authTokenConfigured: boolean;
      phoneNumber: string | null;
      missingVariables: string[];
    };
  };
  stats: {
    totalSent: number;
    totalFailed: number;
    otpSent24h: number;
    otpFailed24h: number;
    activeOtpChallenges: number;
  };
  logs: SmsDeliveryLogItem[];
  failedReports: SmsDeliveryLogItem[];
}

export async function getSmsDashboardData(): Promise<SmsDashboardData> {
  return founderApiRequest<SmsDashboardData>('/sms/config');
}

export async function updateSmsProvider(smsProvider: 'msg91' | 'twilio'): Promise<SmsDashboardData & { message?: string }> {
  return founderApiRequest('/sms/provider', {
    method: 'PATCH',
    body: JSON.stringify({ smsProvider }),
  });
}

export async function sendAdminTestSms(phone: string): Promise<{
  sent: boolean;
  provider: string;
  providerMessageId: string;
  maskedPhone: string;
  message: string;
}> {
  return founderApiRequest('/sms/test', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

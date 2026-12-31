import { AiUsageMonthlyModel, SubscriptionModel, ShopModel } from '../../models/index.js';

export const PLAN_AI_LIMITS: Record<string, number> = {
  FREE: 1000,
  TRIAL: 1000,
  STARTER: 1500,
  BASIC: 1500,
  GROWTH: 3000,
  PRO: 3000,
  PREMIUM: 5000,
  ENTERPRISE: 10000,
};

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export async function getMonthlyLimitForShop(shopId: string): Promise<{ planCode: string; monthlyLimit: number }> {
  const defaultLimit = Math.max(10, Number(process.env.AI_DEFAULT_MONTHLY_LIMIT) || 100);
  const sub = await SubscriptionModel.findOne({ shopId, status: { $in: ['ACTIVE', 'TRIAL'] } })
    .sort({ startsAt: -1 })
    .select('planCode status')
    .lean();

  const planCode = (sub?.planCode || 'FREE').toUpperCase();
  const monthlyLimit = PLAN_AI_LIMITS[planCode] ?? defaultLimit;
  return { planCode, monthlyLimit };
}

export async function getShopAiUsageSummary(shopId: string) {
  const monthKey = getCurrentMonthKey();
  const [{ planCode, monthlyLimit }, usage] = await Promise.all([
    getMonthlyLimitForShop(shopId),
    AiUsageMonthlyModel.findOne({ shopId, monthKey }).lean(),
  ]);

  const used = usage?.requestCount || 0;
  return {
    monthKey,
    planCode,
    monthlyLimit,
    usedRequests: used,
    remainingRequests: Math.max(0, monthlyLimit - used),
    llmRequests: usage?.llmRequestCount || 0,
    fallbackRequests: usage?.fallbackRequestCount || 0,
    totalTokens: usage?.totalTokens || 0,
    lastUsedAt: usage?.lastUsedAt || null,
  };
}

export async function enforceAiUsageQuota(shopId: string) {
  const summary = await getShopAiUsageSummary(shopId);
  if (summary.usedRequests >= summary.monthlyLimit) {
    const err = Object.assign(
      new Error(
        `Monthly AI Assistant limit reached (${summary.usedRequests}/${summary.monthlyLimit} requests on ${summary.planCode} plan). Upgrade your plan to continue.`
      ),
      { statusCode: 429, code: 'AI_QUOTA_EXCEEDED' }
    );
    throw err;
  }
  return summary;
}

export async function recordAiUsage(params: {
  shopId: string;
  mode: 'LLM_GROUNDED' | 'VERIFIED_ANALYTICS_FALLBACK' | 'GUARDRAIL_BLOCKED';
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}) {
  const monthKey = getCurrentMonthKey();
  const inc: Record<string, number> = {
    requestCount: 1,
  };
  if (params.mode === 'LLM_GROUNDED') inc.llmRequestCount = 1;
  else if (params.mode === 'VERIFIED_ANALYTICS_FALLBACK') inc.fallbackRequestCount = 1;
  else inc.blockedRequestCount = 1;

  if (params.promptTokens) inc.promptTokens = params.promptTokens;
  if (params.completionTokens) inc.completionTokens = params.completionTokens;
  if (params.totalTokens) inc.totalTokens = params.totalTokens;

  await AiUsageMonthlyModel.findOneAndUpdate(
    { shopId: params.shopId, monthKey },
    {
      $inc: inc,
      $set: { lastUsedAt: new Date() },
    },
    { upsert: true }
  );
}

/**
 * Super Admin cross-shop usage overview — NEVER exposes private conversation transcripts.
 */
export async function getAdminAiUsageOverview(monthKey = getCurrentMonthKey()) {
  const rows = await AiUsageMonthlyModel.find({ monthKey })
    .sort({ requestCount: -1 })
    .limit(100)
    .lean();

  const shopIds = rows.map((r) => r.shopId);
  const shops = shopIds.length
    ? await ShopModel.find({ _id: { $in: shopIds } }).select('_id name city').lean()
    : [];
  const shopMap = new Map(shops.map((s) => [s._id, s]));

  const totals = rows.reduce(
    (acc, r) => {
      acc.totalRequests += r.requestCount || 0;
      acc.llmRequests += r.llmRequestCount || 0;
      acc.fallbackRequests += r.fallbackRequestCount || 0;
      acc.blockedRequests += r.blockedRequestCount || 0;
      acc.totalTokens += r.totalTokens || 0;
      return acc;
    },
    {
      totalRequests: 0,
      llmRequests: 0,
      fallbackRequests: 0,
      blockedRequests: 0,
      totalTokens: 0,
    }
  );

  return {
    monthKey,
    activeShops: rows.length,
    totals,
    byShop: rows.map((r) => ({
      shopId: r.shopId,
      shopName: shopMap.get(r.shopId)?.name || 'Unknown Shop',
      city: shopMap.get(r.shopId)?.city || null,
      requestCount: r.requestCount,
      llmRequestCount: r.llmRequestCount,
      fallbackRequestCount: r.fallbackRequestCount,
      blockedRequestCount: r.blockedRequestCount,
      totalTokens: r.totalTokens,
      lastUsedAt: r.lastUsedAt,
    })),
    privacyNote: 'Usage metrics only. Shop conversation transcripts are never exposed here.',
  };
}

import { apiClient, getApiBaseUrl } from "./api-client";

export type BillingPlan = "FREE" | "TRIAL" | "PRO" | "TEAM";
export type SubscriptionStatus =
  | "INCOMPLETE"
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELED"
  | "UNPAID";

export type UsageMetric = "jobs" | "users" | "candidates" | "aiActions" | "storageBytes";

export type PlanDefinition = {
  description: string;
  limits: Record<UsageMetric, number>;
  name: string;
  plan: BillingPlan;
  priceIdEnv?: string;
};

export type BillingOverview = {
  plans: PlanDefinition[];
  subscription: {
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    currentPeriodStart: string | null;
    id: string;
    organizationId: string;
    plan: BillingPlan;
    status: SubscriptionStatus;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    trialEndsAt: string | null;
  };
  usage: Record<
    UsageMetric,
    {
      limit: number;
      remaining: number;
      used: number;
    }
  >;
};

export function getBillingOverview(accessToken: string) {
  return apiClient<BillingOverview>(`${getApiBaseUrl()}/billing/subscription`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function createCheckoutSession(accessToken: string, plan: Exclude<BillingPlan, "FREE" | "TRIAL">) {
  return apiClient<{ url: string }>(`${getApiBaseUrl()}/billing/checkout`, {
    body: JSON.stringify({ plan }),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    method: "POST",
  });
}

export function createBillingPortalSession(accessToken: string) {
  return apiClient<{ url: string }>(`${getApiBaseUrl()}/billing/portal`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    method: "POST",
  });
}

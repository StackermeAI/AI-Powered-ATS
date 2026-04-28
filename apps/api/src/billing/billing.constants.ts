export type BillingPlan = "FREE" | "TRIAL" | "PRO" | "TEAM";

export type SubscriptionStatus =
  | "INCOMPLETE"
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELED"
  | "UNPAID";

export type UsageMetric = "jobs" | "users" | "candidates" | "aiActions" | "storageBytes";

export type PlanLimits = Record<UsageMetric, number>;

export type PlanDefinition = {
  description: string;
  limits: PlanLimits;
  name: string;
  plan: BillingPlan;
  priceIdEnv?: string;
};

export const BILLING_PLANS: Record<BillingPlan, PlanDefinition> = {
  FREE: {
    description: "A small workspace for evaluation.",
    limits: {
      aiActions: 25,
      candidates: 50,
      jobs: 2,
      storageBytes: 250 * 1024 * 1024,
      users: 2,
    },
    name: "Free",
    plan: "FREE",
  },
  TRIAL: {
    description: "Time-boxed access while a team evaluates the ATS.",
    limits: {
      aiActions: 250,
      candidates: 500,
      jobs: 10,
      storageBytes: 2 * 1024 * 1024 * 1024,
      users: 5,
    },
    name: "Trial",
    plan: "TRIAL",
  },
  PRO: {
    description: "For growing recruiting teams.",
    limits: {
      aiActions: 2500,
      candidates: 5000,
      jobs: 100,
      storageBytes: 25 * 1024 * 1024 * 1024,
      users: 25,
    },
    name: "Pro",
    plan: "PRO",
    priceIdEnv: "STRIPE_PRO_PRICE_ID",
  },
  TEAM: {
    description: "Higher limits for larger hiring organizations.",
    limits: {
      aiActions: 10000,
      candidates: 25000,
      jobs: 500,
      storageBytes: 100 * 1024 * 1024 * 1024,
      users: 100,
    },
    name: "Team",
    plan: "TEAM",
    priceIdEnv: "STRIPE_TEAM_PRICE_ID",
  },
};

export const ACTIVE_BILLING_STATUSES: SubscriptionStatus[] = ["ACTIVE", "TRIALING"];

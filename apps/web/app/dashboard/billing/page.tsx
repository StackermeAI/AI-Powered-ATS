"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  type BillingOverview,
  type BillingPlan,
  createBillingPortalSession,
  createCheckoutSession,
  getBillingOverview,
} from "@/lib/billing";
import { Button } from "@/components/shared/button";
import { DataStateCard } from "@/components/shared/data-state-card";
import { useAuth } from "@/hooks/useAuth";

const metricLabels = {
  aiActions: "AI actions",
  candidates: "Candidates",
  jobs: "Jobs",
  storageBytes: "Storage",
  users: "Users",
};

function formatNumber(value: number) {
  return value.toLocaleString("en-US");
}

function formatLimit(metric: string, value: number) {
  if (metric !== "storageBytes") {
    return formatNumber(value);
  }

  if (value >= 1024 * 1024 * 1024) {
    return `${Math.round(value / (1024 * 1024 * 1024))} GB`;
  }

  return `${Math.round(value / (1024 * 1024))} MB`;
}

function formatDate(value: string | null) {
  if (!value) {
    return "Not set";
  }

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function DashboardBillingPage() {
  const { accessToken, user } = useAuth();
  const [billing, setBilling] = useState<BillingOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const loadBilling = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      setBilling(await getBillingOverview(accessToken));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Billing could not be loaded");
    } finally {
      setIsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  const currentPlan = useMemo(() => {
    if (!billing) {
      return null;
    }

    return billing.plans.find((plan) => plan.plan === billing.subscription.plan) ?? null;
  }, [billing]);

  async function openCheckout(plan: Exclude<BillingPlan, "FREE" | "TRIAL">) {
    if (!accessToken) {
      return;
    }

    setPendingAction(plan);
    setError(null);

    try {
      const session = await createCheckoutSession(accessToken, plan);
      window.location.assign(session.url);
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : "Checkout could not be started");
    } finally {
      setPendingAction(null);
    }
  }

  async function openBillingPortal() {
    if (!accessToken) {
      return;
    }

    setPendingAction("portal");
    setError(null);

    try {
      const session = await createBillingPortalSession(accessToken);
      window.location.assign(session.url);
    } catch (portalError) {
      setError(portalError instanceof Error ? portalError.message : "Billing portal could not be opened");
    } finally {
      setPendingAction(null);
    }
  }

  if (isLoading && !billing) {
    return (
      <div className="billing-page">
        <section className="section-card billing-loading-card">
          <span className="section-badge">Billing</span>
          <h2>Loading subscription status</h2>
          <p>Checking plan limits and usage for this organization.</p>
        </section>
      </div>
    );
  }

  if (!billing) {
    return (
      <DataStateCard
        actionLabel="Retry billing"
        description={error ?? "Billing data is not available right now."}
        onAction={() => {
          void loadBilling();
        }}
        title="Billing is unavailable"
      />
    );
  }

  return (
    <div className="billing-page">
      <section className="section-card billing-hero">
        <div className="billing-hero-copy">
          <span className="section-badge">Subscription</span>
          <h2>{currentPlan?.name ?? billing.subscription.plan} plan</h2>
          <p>
            {billing.subscription.status.toLowerCase().replace("_", " ")} account for{" "}
            {user?.organizationId ?? "this organization"}. Trial ends {formatDate(billing.subscription.trialEndsAt)}.
          </p>
        </div>
        <div className="billing-hero-actions">
          <Button
            disabled={!billing.subscription.stripeCustomerId}
            isLoading={pendingAction === "portal"}
            onClick={() => {
              void openBillingPortal();
            }}
            variant="secondary"
          >
            Billing portal
          </Button>
          <Button
            isLoading={pendingAction === "PRO"}
            onClick={() => {
              void openCheckout("PRO");
            }}
          >
            Upgrade to Pro
          </Button>
        </div>
      </section>

      {error ? (
        <DataStateCard
          actionLabel="Dismiss"
          description={error}
          onAction={() => setError(null)}
          title="Billing action failed"
        />
      ) : null}

      <section className="billing-usage-grid">
        {Object.entries(billing.usage).map(([metric, usage]) => {
          const percent = usage.limit > 0 ? Math.min((usage.used / usage.limit) * 100, 100) : 0;

          return (
            <article className="metric-card billing-usage-card" key={metric}>
              <h3>{metricLabels[metric as keyof typeof metricLabels]}</h3>
              <div className="metric-value">{formatLimit(metric, usage.used)}</div>
              <p>
                {formatLimit(metric, usage.remaining)} remaining of {formatLimit(metric, usage.limit)}
              </p>
              <div className="billing-meter" aria-hidden="true">
                <span style={{ width: `${percent}%` }} />
              </div>
            </article>
          );
        })}
      </section>

      <section className="section-card billing-plan-grid">
        {billing.plans.map((plan) => {
          const isCurrent = plan.plan === billing.subscription.plan;
          const isPaid = plan.plan === "PRO" || plan.plan === "TEAM";

          return (
            <article className={`billing-plan-card${isCurrent ? " is-current" : ""}`} key={plan.plan}>
              <div>
                <span className="line-item-pill">{isCurrent ? "Current" : plan.plan}</span>
                <h3>{plan.name}</h3>
                <p>{plan.description}</p>
              </div>
              <ul>
                {Object.entries(plan.limits).map(([metric, limit]) => (
                  <li key={metric}>
                    <strong>{metricLabels[metric as keyof typeof metricLabels]}</strong>
                    <span>{formatLimit(metric, limit)}</span>
                  </li>
                ))}
              </ul>
              {isPaid ? (
                <Button
                  disabled={isCurrent}
                  isLoading={pendingAction === plan.plan}
                  onClick={() => {
                    void openCheckout(plan.plan as Exclude<BillingPlan, "FREE" | "TRIAL">);
                  }}
                  variant={isCurrent ? "secondary" : "primary"}
                >
                  {isCurrent ? "Current plan" : `Choose ${plan.name}`}
                </Button>
              ) : null}
            </article>
          );
        })}
      </section>
    </div>
  );
}

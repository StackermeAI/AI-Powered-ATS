import { randomUUID } from "node:crypto";
import { createHmac, timingSafeEqual } from "node:crypto";
import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Prisma } from "@ai-powered-ats/db";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { EmailService } from "../email/email.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  ACTIVE_BILLING_STATUSES,
  BILLING_PLANS,
  type BillingPlan,
  type SubscriptionStatus,
  type UsageMetric,
} from "./billing.constants";
import { StripeBillingClient } from "./stripe-billing.client";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

type SubscriptionRecord = {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  currentPeriodStart: Date | null;
  id: string;
  organizationId: string;
  plan: BillingPlan;
  status: SubscriptionStatus;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  trialEndsAt: Date | null;
};

type UsageSnapshot = Record<UsageMetric, number>;

type StripeEvent = {
  type?: string;
  data?: {
    object?: StripeCheckoutSession | StripeSubscription;
  };
};

type StripeCheckoutSession = {
  customer?: string;
  metadata?: Record<string, string | undefined>;
  subscription?: string;
};

type StripeSubscription = {
  cancel_at_period_end?: boolean;
  current_period_end?: number;
  current_period_start?: number;
  customer?: string;
  id?: string;
  metadata?: Record<string, string | undefined>;
  status?: string;
};

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeBillingClient: StripeBillingClient,
    private readonly emailService: EmailService,
  ) {}

  listPlans() {
    return Object.values(BILLING_PLANS);
  }

  async ensureTrialSubscription(organizationId: string, client: PrismaClientLike = this.prisma) {
    const existing = await this.findSubscription(organizationId, client);

    if (existing) {
      return existing;
    }

    const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    await client.$executeRaw`
      INSERT INTO "OrganizationSubscription" (
        "id",
        "organizationId",
        "plan",
        "status",
        "trialEndsAt",
        "updatedAt"
      )
      VALUES (${randomUUID()}, ${organizationId}, 'TRIAL'::"BillingPlan", 'TRIALING'::"SubscriptionStatus", ${trialEndsAt}, ${new Date()})
      ON CONFLICT ("organizationId") DO NOTHING
    `;

    return this.findSubscriptionOrDefault(organizationId, client);
  }

  async getBillingOverview(currentUser: AuthenticatedUser) {
    const subscription = await this.findSubscriptionOrDefault(currentUser.organizationId);
    const usage = await this.getUsageSnapshot(currentUser.organizationId);
    const plan = BILLING_PLANS[subscription.plan];

    return {
      plans: this.listPlans(),
      subscription: this.serializeSubscription(subscription),
      usage: Object.fromEntries(
        Object.entries(plan.limits).map(([metric, limit]) => {
          const used = usage[metric as UsageMetric];

          return [
            metric,
            {
              limit,
              remaining: Math.max(limit - used, 0),
              used,
            },
          ];
        }),
      ),
    };
  }

  async createCheckoutSession(currentUser: AuthenticatedUser, plan: unknown) {
    const normalizedPlan = this.normalizePaidPlan(plan);
    const priceId = this.getStripePriceId(normalizedPlan);
    const customerId = await this.getOrCreateStripeCustomer(currentUser);
    const session = await this.stripeBillingClient.createCheckoutSession({
      customerId,
      organizationId: currentUser.organizationId,
      plan: normalizedPlan,
      priceId,
      returnBaseUrl: this.getAppBaseUrl(),
    });

    if (!session.url) {
      throw new BadRequestException("Stripe did not return a checkout URL");
    }

    return { url: session.url };
  }

  async createPortalSession(currentUser: AuthenticatedUser) {
    const subscription = await this.findSubscriptionOrDefault(currentUser.organizationId);

    if (!subscription.stripeCustomerId) {
      throw new BadRequestException("This organization does not have a Stripe customer yet");
    }

    const session = await this.stripeBillingClient.createBillingPortalSession({
      customerId: subscription.stripeCustomerId,
      returnBaseUrl: this.getAppBaseUrl(),
    });

    if (!session.url) {
      throw new BadRequestException("Stripe did not return a billing portal URL");
    }

    return { url: session.url };
  }

  async handleStripeWebhook(input: {
    body: unknown;
    rawBody?: Buffer;
    signature?: string;
  }) {
    this.verifyStripeSignature(input.rawBody, input.signature);

    const event = input.body as StripeEvent;

    switch (event.type) {
      case "checkout.session.completed":
        await this.applyCheckoutSession(event.data?.object as StripeCheckoutSession | undefined);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await this.applyStripeSubscription(event.data?.object as StripeSubscription | undefined);
        break;
      default:
        break;
    }

    return { received: true };
  }

  async assertWithinLimit(
    organizationId: string,
    metric: UsageMetric,
    increment = 1,
  ) {
    const subscription = await this.findSubscriptionOrDefault(organizationId);

    if (!ACTIVE_BILLING_STATUSES.includes(subscription.status)) {
      throw new ForbiddenException("Your subscription is not active");
    }

    const usage = await this.getUsageSnapshot(organizationId);
    const limit = BILLING_PLANS[subscription.plan].limits[metric];

    if (usage[metric] + increment > limit) {
      throw new ForbiddenException(`${metric} usage limit reached for the current plan`);
    }
  }

  async recordAiAction(organizationId: string, quantity = 1, metadata?: Prisma.InputJsonValue) {
    await this.prisma.$executeRaw`
      INSERT INTO "UsageEvent" ("id", "organizationId", "metric", "quantity", "metadata")
      VALUES (${randomUUID()}, ${organizationId}, 'AI_ACTION'::"UsageMetric", ${quantity}, ${metadata ?? null})
    `;
  }

  private async getOrCreateStripeCustomer(currentUser: AuthenticatedUser) {
    let subscription = await this.findSubscriptionOrDefault(currentUser.organizationId);

    if (subscription.stripeCustomerId) {
      return subscription.stripeCustomerId;
    }

    const customer = await this.stripeBillingClient.createCustomer({
      email: currentUser.email,
      name: currentUser.name ?? currentUser.email,
    });

    await this.prisma.$executeRaw`
      INSERT INTO "OrganizationSubscription" (
        "id",
        "organizationId",
        "plan",
        "status",
        "stripeCustomerId",
        "updatedAt"
      )
      VALUES (${randomUUID()}, ${currentUser.organizationId}, 'TRIAL'::"BillingPlan", 'TRIALING'::"SubscriptionStatus", ${customer.id}, ${new Date()})
      ON CONFLICT ("organizationId")
      DO UPDATE SET "stripeCustomerId" = ${customer.id}, "updatedAt" = ${new Date()}
    `;

    subscription = await this.findSubscriptionOrDefault(currentUser.organizationId);

    return subscription.stripeCustomerId ?? customer.id;
  }

  private async applyCheckoutSession(session: StripeCheckoutSession | undefined) {
    const organizationId = this.normalizeOptionalString(session?.metadata?.organizationId);
    const plan = this.normalizePlan(session?.metadata?.plan);
    const customerId = this.normalizeOptionalString(session?.customer);
    const subscriptionId = this.normalizeOptionalString(session?.subscription);

    if (!organizationId || !customerId || !subscriptionId) {
      return;
    }

    await this.prisma.$executeRaw`
      INSERT INTO "OrganizationSubscription" (
        "id",
        "organizationId",
        "plan",
        "status",
        "stripeCustomerId",
        "stripeSubscriptionId",
        "updatedAt"
      )
      VALUES (
        ${randomUUID()},
        ${organizationId},
        ${plan}::"BillingPlan",
        'ACTIVE'::"SubscriptionStatus",
        ${customerId},
        ${subscriptionId},
        ${new Date()}
      )
      ON CONFLICT ("organizationId")
      DO UPDATE SET
        "plan" = ${plan}::"BillingPlan",
        "status" = 'ACTIVE'::"SubscriptionStatus",
        "stripeCustomerId" = ${customerId},
        "stripeSubscriptionId" = ${subscriptionId},
        "updatedAt" = ${new Date()}
    `;
    await this.sendBillingNotice({
      currentPeriodEnd: null,
      organizationId,
      plan,
      status: "ACTIVE",
    });
  }

  private async applyStripeSubscription(subscription: StripeSubscription | undefined) {
    const subscriptionId = this.normalizeOptionalString(subscription?.id);
    const customerId = this.normalizeOptionalString(subscription?.customer);
    const organizationId = this.normalizeOptionalString(subscription?.metadata?.organizationId);
    const plan = this.normalizePlan(subscription?.metadata?.plan);
    const status = this.normalizeStripeStatus(subscription?.status);
    const currentPeriodStart = this.fromUnixSeconds(subscription?.current_period_start);
    const currentPeriodEnd = this.fromUnixSeconds(subscription?.current_period_end);
    const cancelAtPeriodEnd = Boolean(subscription?.cancel_at_period_end);

    if (!subscriptionId && !customerId && !organizationId) {
      return;
    }

    await this.prisma.$executeRaw`
      UPDATE "OrganizationSubscription"
      SET
        "plan" = ${plan}::"BillingPlan",
        "status" = ${status}::"SubscriptionStatus",
        "stripeSubscriptionId" = COALESCE(${subscriptionId}, "stripeSubscriptionId"),
        "currentPeriodStart" = ${currentPeriodStart},
        "currentPeriodEnd" = ${currentPeriodEnd},
        "cancelAtPeriodEnd" = ${cancelAtPeriodEnd},
        "updatedAt" = ${new Date()}
      WHERE
        (${organizationId} IS NOT NULL AND "organizationId" = ${organizationId})
        OR (${subscriptionId} IS NOT NULL AND "stripeSubscriptionId" = ${subscriptionId})
        OR (${customerId} IS NOT NULL AND "stripeCustomerId" = ${customerId})
    `;

    const resolvedOrganizationId =
      organizationId ?? (await this.findSubscriptionOrganizationId(subscriptionId, customerId));

    if (resolvedOrganizationId) {
      await this.sendBillingNotice({
        currentPeriodEnd,
        organizationId: resolvedOrganizationId,
        plan,
        status,
      });
    }
  }

  private async getUsageSnapshot(organizationId: string): Promise<UsageSnapshot> {
    const [jobs, users, candidates, storageRows, aiRows] = await Promise.all([
      this.prisma.job.count({ where: { organizationId } }),
      this.prisma.user.count({ where: { organizationId } }),
      this.prisma.candidate.count({ where: { organizationId } }),
      this.prisma.resume.aggregate({
        _sum: { fileSizeBytes: true },
        where: {
          candidate: {
            organizationId,
          },
        },
      }),
      this.prisma.$queryRaw<Array<{ total: number | bigint | null }>>`
        SELECT COALESCE(SUM("quantity"), 0) AS "total"
        FROM "UsageEvent"
        WHERE "organizationId" = ${organizationId}
          AND "metric" = 'AI_ACTION'::"UsageMetric"
          AND "createdAt" >= date_trunc('month', CURRENT_TIMESTAMP)
      `,
    ]);

    return {
      aiActions: Number(aiRows[0]?.total ?? 0),
      candidates,
      jobs,
      storageBytes: storageRows._sum.fileSizeBytes ?? 0,
      users,
    };
  }

  private async findSubscriptionOrDefault(
    organizationId: string,
    client: PrismaClientLike = this.prisma,
  ) {
    return (
      (await this.findSubscription(organizationId, client)) ?? {
        cancelAtPeriodEnd: false,
        currentPeriodEnd: null,
        currentPeriodStart: null,
        id: "",
        organizationId,
        plan: "FREE" as const,
        status: "ACTIVE" as const,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        trialEndsAt: null,
      }
    );
  }

  private async findSubscription(organizationId: string, client: PrismaClientLike = this.prisma) {
    const rows = await client.$queryRaw<SubscriptionRecord[]>`
      SELECT
        "id",
        "organizationId",
        "plan",
        "status",
        "stripeCustomerId",
        "stripeSubscriptionId",
        "currentPeriodStart",
        "currentPeriodEnd",
        "trialEndsAt",
        "cancelAtPeriodEnd"
      FROM "OrganizationSubscription"
      WHERE "organizationId" = ${organizationId}
      LIMIT 1
    `;

    return rows[0] ?? null;
  }

  private async findSubscriptionOrganizationId(
    subscriptionId: string | null,
    customerId: string | null,
  ) {
    const rows = await this.prisma.$queryRaw<Array<{ organizationId: string }>>`
      SELECT "organizationId"
      FROM "OrganizationSubscription"
      WHERE (${subscriptionId} IS NOT NULL AND "stripeSubscriptionId" = ${subscriptionId})
         OR (${customerId} IS NOT NULL AND "stripeCustomerId" = ${customerId})
      LIMIT 1
    `;

    return rows[0]?.organizationId ?? null;
  }

  private async sendBillingNotice(input: {
    currentPeriodEnd: Date | null;
    organizationId: string;
    plan: BillingPlan;
    status: SubscriptionStatus;
  }) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: input.organizationId },
      select: {
        name: true,
        users: {
          where: {
            role: "ADMIN",
          },
          select: {
            email: true,
          },
        },
      },
    });

    if (!organization) {
      return;
    }

    const billingUrl = `${this.getAppBaseUrl()}/dashboard/billing`;

    await Promise.all(
      organization.users.map((user) =>
        this.emailService.sendBillingNotice({
          billingUrl,
          currentPeriodEnd: input.currentPeriodEnd?.toISOString() ?? null,
          organizationName: organization.name,
          plan: input.plan,
          recipientEmail: user.email,
          status: input.status,
        }),
      ),
    );
  }

  private getStripePriceId(plan: BillingPlan) {
    const envName = BILLING_PLANS[plan].priceIdEnv;
    const priceId = envName ? process.env[envName]?.trim() : undefined;

    if (!priceId) {
      throw new BadRequestException(`${envName ?? "Stripe price"} is not configured`);
    }

    return priceId;
  }

  private normalizePaidPlan(value: unknown): BillingPlan {
    if (value !== "PRO" && value !== "TEAM") {
      throw new BadRequestException("plan must be PRO or TEAM");
    }

    return value;
  }

  private normalizePlan(value: unknown): BillingPlan {
    return value === "PRO" || value === "TEAM" ? value : "PRO";
  }

  private normalizeStripeStatus(value: unknown): SubscriptionStatus {
    switch (value) {
      case "trialing":
        return "TRIALING";
      case "active":
        return "ACTIVE";
      case "past_due":
        return "PAST_DUE";
      case "canceled":
        return "CANCELED";
      case "unpaid":
        return "UNPAID";
      case "incomplete":
      default:
        return "INCOMPLETE";
    }
  }

  private normalizeOptionalString(value: unknown) {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
  }

  private fromUnixSeconds(value: unknown) {
    return typeof value === "number" && Number.isFinite(value) ? new Date(value * 1000) : null;
  }

  private verifyStripeSignature(rawBody: Buffer | undefined, signatureHeader: string | undefined) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

    if (!webhookSecret) {
      if (process.env.NODE_ENV === "production") {
        throw new UnauthorizedException("Stripe webhook secret is not configured");
      }

      return;
    }

    if (!rawBody || !signatureHeader) {
      throw new UnauthorizedException("Missing Stripe webhook signature");
    }

    const signatureParts = Object.fromEntries(
      signatureHeader.split(",").map((part) => {
        const [key, value] = part.split("=");

        return [key, value];
      }),
    );
    const timestamp = signatureParts.t;
    const signature = signatureParts.v1;

    if (!timestamp || !signature) {
      throw new UnauthorizedException("Invalid Stripe webhook signature");
    }

    const expectedSignature = createHmac("sha256", webhookSecret)
      .update(`${timestamp}.${rawBody.toString("utf8")}`)
      .digest("hex");
    const expected = Buffer.from(expectedSignature, "hex");
    const received = Buffer.from(signature, "hex");

    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      throw new UnauthorizedException("Invalid Stripe webhook signature");
    }
  }

  private getAppBaseUrl() {
    return process.env.APP_BASE_URL?.trim() || process.env.WEB_ORIGIN?.trim() || "http://localhost:3000";
  }

  private serializeSubscription(subscription: SubscriptionRecord) {
    return {
      ...subscription,
      currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
      currentPeriodStart: subscription.currentPeriodStart?.toISOString() ?? null,
      trialEndsAt: subscription.trialEndsAt?.toISOString() ?? null,
    };
  }
}

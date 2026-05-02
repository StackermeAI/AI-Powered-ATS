import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { BillingService } from "./billing.service";

function mockResolved<T>(value: T) {
  return jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(value);
}

function createBillingService(prisma: Record<string, unknown>) {
  return new BillingService(prisma as never, {} as never, {} as never);
}

function createUsagePrisma(input?: {
  aiActions?: number;
  candidates?: number;
  jobs?: number;
  storageBytes?: number;
  users?: number;
}) {
  return {
    $queryRaw: jest
      .fn<(...args: unknown[]) => Promise<unknown[]>>()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: input?.aiActions ?? 0 }]),
    candidate: {
      count: mockResolved(input?.candidates ?? 0),
    },
    job: {
      count: mockResolved(input?.jobs ?? 0),
    },
    resume: {
      aggregate: mockResolved({
        _sum: {
          fileSizeBytes: input?.storageBytes ?? 0,
        },
      }),
    },
    user: {
      count: mockResolved(input?.users ?? 0),
    },
  };
}

describe("BillingService", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalStripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;

    if (originalStripeWebhookSecret === undefined) {
      delete process.env.STRIPE_WEBHOOK_SECRET;
    } else {
      process.env.STRIPE_WEBHOOK_SECRET = originalStripeWebhookSecret;
    }
  });

  it("blocks writes when a free organization reaches its job limit", async () => {
    const prisma = createUsagePrisma({ jobs: 2 });
    const service = createBillingService(prisma);

    await expect(service.assertWithinLimit("org-a", "jobs")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("returns organization-scoped usage and limits", async () => {
    const prisma = createUsagePrisma({
      aiActions: 3,
      candidates: 4,
      jobs: 1,
      storageBytes: 1024,
      users: 2,
    });
    const service = createBillingService(prisma);

    const overview = await service.getBillingOverview({
      email: "admin@example.com",
      id: "user-a",
      name: "Admin",
      organizationId: "org-a",
      role: "ADMIN",
      sessionId: "session-a",
    });

    expect(overview.subscription.plan).toBe("FREE");
    expect(overview.usage.jobs.used).toBe(1);
    expect(overview.usage.candidates.used).toBe(4);
    expect(prisma.job.count).toHaveBeenCalledWith({ where: { organizationId: "org-a" } });
    expect(prisma.user.count).toHaveBeenCalledWith({ where: { organizationId: "org-a" } });
    expect(prisma.candidate.count).toHaveBeenCalledWith({ where: { organizationId: "org-a" } });
    expect(prisma.resume.aggregate).toHaveBeenCalledWith({
      _sum: { fileSizeBytes: true },
      where: {
        candidate: {
          organizationId: "org-a",
        },
      },
    });
  });

  it("requires Stripe webhook verification to be configured in production", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const service = createBillingService({});

    await expect(
      service.handleStripeWebhook({
        body: {
          type: "checkout.session.completed",
        },
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("allows unsigned Stripe webhook handling outside production", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const service = createBillingService({});

    await expect(
      service.handleStripeWebhook({
        body: {
          type: "unknown.event",
        },
      }),
    ).resolves.toEqual({ received: true });
  });
});

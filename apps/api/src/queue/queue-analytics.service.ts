import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { createRedisClient } from "@ai-powered-ats/queue";

export type OrganizationAnalyticsSnapshot = {
  generatedAt: string;
  organizationId: string;
  totals: {
    activeApplications: number;
    candidates: number;
    draftJobs: number;
    publishedJobs: number;
  };
  pipeline: {
    applied: number;
    hired: number;
    interview: number;
    offer: number;
    rejected: number;
    screening: number;
  };
  velocity: {
    averageHoursToScreen: number | null;
    openInterviewsNext7Days: number;
  };
};

function getOrganizationAnalyticsCacheKey(organizationId: string) {
  return `analytics:organization:${organizationId}:summary`;
}

@Injectable()
export class QueueAnalyticsService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueAnalyticsService.name);
  private redis?: ReturnType<typeof createRedisClient>;
  private hasLoggedSnapshotWarning = false;

  async getOrganizationAnalyticsSnapshot(organizationId: string): Promise<OrganizationAnalyticsSnapshot | null> {
    try {
      const snapshot = await this.getRedis().get(getOrganizationAnalyticsCacheKey(organizationId));

      if (!snapshot) {
        return null;
      }

      return JSON.parse(snapshot) as OrganizationAnalyticsSnapshot;
    } catch (error) {
      this.logSnapshotWarning(error);

      return null;
    }
  }

  async onModuleDestroy() {
    if (!this.redis) {
      return;
    }

    try {
      await this.redis.quit();
    } catch {
      this.redis.disconnect();
    }
  }

  private getRedis() {
    this.redis ??= createRedisClient({
      connectTimeout: 1_000,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    return this.redis;
  }

  private logSnapshotWarning(error: unknown) {
    if (this.hasLoggedSnapshotWarning) {
      return;
    }

    this.hasLoggedSnapshotWarning = true;
    const message = error instanceof Error ? error.message : String(error);

    this.logger.warn(
      `Analytics cache snapshot unavailable; falling back to database metrics. ${message}`,
    );
  }
}

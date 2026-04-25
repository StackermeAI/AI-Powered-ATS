import { Injectable, OnModuleDestroy } from "@nestjs/common";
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
  private redis?: ReturnType<typeof createRedisClient>;

  async getOrganizationAnalyticsSnapshot(organizationId: string): Promise<OrganizationAnalyticsSnapshot | null> {
    const snapshot = await this.getRedis().get(getOrganizationAnalyticsCacheKey(organizationId));

    if (!snapshot) {
      return null;
    }

    return JSON.parse(snapshot) as OrganizationAnalyticsSnapshot;
  }

  async onModuleDestroy() {
    await this.redis?.quit();
  }

  private getRedis() {
    this.redis ??= createRedisClient();
    return this.redis;
  }
}

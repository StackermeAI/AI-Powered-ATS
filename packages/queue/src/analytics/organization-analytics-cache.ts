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

const ANALYTICS_CACHE_TTL_SECONDS = 60 * 60 * 6;

export function getOrganizationAnalyticsCacheKey(organizationId: string) {
  return `analytics:organization:${organizationId}:summary`;
}

export function getOrganizationAnalyticsCacheTtlSeconds() {
  return ANALYTICS_CACHE_TTL_SECONDS;
}

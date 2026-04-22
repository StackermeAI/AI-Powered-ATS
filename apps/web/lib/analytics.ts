"use client";

import { apiClient, getApiBaseUrl } from "@/lib/api-client";

export type DashboardAnalyticsSummary = {
  generatedAt: string;
  organizationId: string;
  totals: {
    jobs: number;
    draftJobs: number;
    publishedJobs: number;
    closedJobs: number;
    candidates: number;
    applications: number;
    activeApplications: number;
  };
  pipeline: {
    APPLIED: number;
    SCREENING: number;
    INTERVIEW: number;
    OFFER: number;
    REJECTED: number;
    HIRED: number;
  };
  conversion: {
    interviewRate: number;
    offerRate: number;
    hiredRate: number;
    offerAcceptanceRate: number;
  };
  velocity: {
    averageHoursToScreen: number | null;
    openInterviewsNext7Days: number;
  };
  quality: {
    averageAiScore: number | null;
    averageRecruiterRating: number | null;
  };
  cache: {
    generatedAt: string;
    source: "queue-summary";
  } | null;
};

export function buildDashboardAnalyticsSummaryUrl() {
  return `${getApiBaseUrl()}/analytics/dashboard/summary`;
}

export async function getDashboardAnalyticsSummary(accessToken: string) {
  return apiClient<DashboardAnalyticsSummary>(buildDashboardAnalyticsSummaryUrl(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

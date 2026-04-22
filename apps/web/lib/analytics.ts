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

export type DashboardAnalyticsFunnel = {
  generatedAt: string;
  organizationId: string;
  totalApplications: number;
  rejectedCount: number;
  summary: {
    stageConversionCounts: {
      appliedToScreening: number;
      screeningToInterview: number;
      interviewToOffer: number;
      offerToHired: number;
    };
    dropOffCounts: {
      preScreening: number;
      postScreening: number;
      postInterview: number;
      postOffer: number;
    };
    maxStageCount: number;
  };
  stages: Array<{
    stage: "APPLIED" | "SCREENING" | "INTERVIEW" | "OFFER" | "HIRED";
    count: number;
    conversionFromPrevious: number | null;
    conversionFromApplied: number;
    dropOffFromPrevious: number | null;
    visualization: {
      widthPercent: number;
      intensity: number;
      label: string;
    };
  }>;
};

export function buildDashboardAnalyticsSummaryUrl() {
  return `${getApiBaseUrl()}/analytics/dashboard/summary`;
}

export function buildDashboardAnalyticsFunnelUrl() {
  return `${getApiBaseUrl()}/analytics/dashboard/funnel`;
}

export async function getDashboardAnalyticsSummary(accessToken: string) {
  return apiClient<DashboardAnalyticsSummary>(buildDashboardAnalyticsSummaryUrl(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export async function getDashboardAnalyticsFunnel(accessToken: string) {
  return apiClient<DashboardAnalyticsFunnel>(buildDashboardAnalyticsFunnelUrl(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

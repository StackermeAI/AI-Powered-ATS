"use client";

import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-page-skeleton";
import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";
import { DataStateCard } from "@/components/shared/data-state-card";
import { useDashboardMetrics } from "@/hooks/useDashboardMetrics";
import { useAuth } from "@/hooks/useAuth";

function formatMetricValue(value: number | null | undefined) {
  if (typeof value !== "number") {
    return "--";
  }

  return value.toLocaleString("en-US");
}

function formatHoursToScreen(value: number | null) {
  if (value === null) {
    return "Pending";
  }

  if (value < 24) {
    return `${value}h avg`;
  }

  return `${(value / 24).toFixed(1)}d avg`;
}

export default function DashboardPage() {
  const { accessToken } = useAuth();
  const { summary, isLoading, error, retry } = useDashboardMetrics(accessToken);

  const hires = summary?.pipeline.HIRED ?? 0;
  const rejections = summary?.pipeline.REJECTED ?? 0;
  const totalDecisions = hires + rejections;

  if (isLoading && !summary) {
    return <DashboardPageSkeleton />;
  }

  if (error && !summary) {
    return (
      <DataStateCard
        actionLabel="Retry loading metrics"
        description={error}
        onAction={retry}
        title="Dashboard metrics are unavailable"
      />
    );
  }

  if (!summary) {
    return (
      <DataStateCard
        actionLabel="Retry loading metrics"
        description="No recruiter metrics are available yet for this dashboard view."
        onAction={retry}
        title="No dashboard metrics yet"
      />
    );
  }

  return (
    <DashboardPageTemplate
      accentLabel={isLoading ? "Refreshing" : error ? "Attention" : "Live metrics"}
      description={
        error
          ? `${error} Showing the last successful dashboard snapshot.`
          : "Keep the recruiter team pointed at the roles, candidates, and application outcomes that define hiring momentum."
      }
      highlights={[
        `Published jobs: ${formatMetricValue(summary?.totals.publishedJobs)} active in the recruiter workspace.`,
        `Hires vs rejections: ${formatMetricValue(hires)} to ${formatMetricValue(rejections)} across ${formatMetricValue(totalDecisions)} closed decisions.`,
        `Interview velocity: ${formatMetricValue(summary?.velocity.openInterviewsNext7Days)} scheduled interviews over the next 7 days.`,
      ]}
      metrics={[
        {
          label: "Total jobs",
          value: formatMetricValue(summary?.totals.jobs),
          trend: `${formatMetricValue(summary?.totals.publishedJobs)} published`,
          body: "All recruiter-visible jobs across draft, published, and closed states.",
        },
        {
          label: "Total candidates",
          value: formatMetricValue(summary?.totals.candidates),
          trend: `${formatMetricValue(summary?.totals.activeApplications)} active applications`,
          body: "Candidate volume stays visible so recruiting load and intake scale are easy to read.",
        },
        {
          label: "Total applications",
          value: formatMetricValue(summary?.totals.applications),
          trend: `${summary ? `${summary.conversion.interviewRate}% interview rate` : "--"}`,
          body: "Application volume reflects the top of the funnel and how much active review is in flight.",
        },
        {
          label: "Hires / rejections",
          value: `${formatMetricValue(hires)} / ${formatMetricValue(rejections)}`,
          trend: summary ? `${summary.conversion.hiredRate}% hired rate` : "--",
          body: "Decision outcomes make late-stage health visible without leaving the overview page.",
        },
      ]}
      primaryItems={[
        {
          title: "Pipeline snapshot",
          meta: `Applied ${formatMetricValue(summary?.pipeline.APPLIED)}, screening ${formatMetricValue(summary?.pipeline.SCREENING)}, interview ${formatMetricValue(summary?.pipeline.INTERVIEW)}.`,
          pill: "Funnel",
        },
        {
          title: "Decision health",
          meta: `Offers at ${formatMetricValue(summary?.pipeline.OFFER)} with ${summary ? `${summary.conversion.offerAcceptanceRate}% offer acceptance` : "offer acceptance pending"}.`,
          pill: "Outcome",
        },
        {
          title: "Recruiter responsiveness",
          meta: `Average time to screen is ${formatHoursToScreen(summary?.velocity.averageHoursToScreen ?? null)}.`,
          pill: "Speed",
        },
      ]}
      secondaryItems={[
        {
          title: "Quality signal",
          meta: `Average AI score: ${summary?.quality.averageAiScore ?? "Pending"}${summary?.quality.averageAiScore !== null && summary?.quality.averageAiScore !== undefined ? "/100" : ""}.`,
          pill: "Score",
        },
        {
          title: "Manual review signal",
          meta: `Average recruiter rating: ${summary?.quality.averageRecruiterRating ?? "Pending"}${summary?.quality.averageRecruiterRating !== null && summary?.quality.averageRecruiterRating !== undefined ? "/5" : ""}.`,
          pill: "Review",
        },
        {
          title: "Cache status",
          meta: summary?.cache
            ? `Queue snapshot available from ${new Date(summary.cache.generatedAt).toLocaleString()}.`
            : "Live metrics are rendering without a cached queue snapshot.",
          pill: error ? "Retry available" : summary?.cache ? "Cached" : "Live",
        },
      ]}
      title="Run recruiting from one clear operating view"
    />
  );
}

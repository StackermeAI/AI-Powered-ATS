"use client";

import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardFunnel } from "@/hooks/useDashboardFunnel";
import { useDashboardJobsAnalytics } from "@/hooks/useDashboardJobsAnalytics";

function formatPercent(value: number | null | undefined) {
  if (typeof value !== "number") {
    return "--";
  }

  return `${value}%`;
}

function formatCount(value: number | null | undefined) {
  if (typeof value !== "number") {
    return "--";
  }

  return value.toLocaleString("en-US");
}

function formatStageLabel(stage: string) {
  return stage.charAt(0) + stage.slice(1).toLowerCase();
}

export default function DashboardAnalyticsPage() {
  const { accessToken } = useAuth();
  const { funnel, isLoading, error } = useDashboardFunnel(accessToken);
  const {
    jobsAnalytics,
    isLoading: isJobsLoading,
    error: jobsError,
  } = useDashboardJobsAnalytics(accessToken, 5);
  const [applied, screening, interview, offer, hired] = funnel?.stages ?? [];
  const topJob = jobsAnalytics?.items[0] ?? null;
  const isLoadingPage = isLoading || isJobsLoading;
  const pageError = error ?? jobsError ?? null;

  return (
    <DashboardPageTemplate
      accentLabel={isLoadingPage ? "Loading" : pageError ? "Attention" : "Analytics live"}
      description={
        pageError
          ? pageError
          : "Read hiring funnel movement and job performance in the same recruiter shell used for day-to-day hiring work."
      }
      highlights={[
        `Applied to screening: ${formatCount(funnel?.summary.stageConversionCounts.appliedToScreening)} candidates advanced.`,
        `Top job volume: ${topJob ? `${topJob.title} has ${formatCount(topJob.totals.applications)} applications` : "Job performance metrics are loading"}.`,
        `Offer to hired: ${formatCount(funnel?.summary.stageConversionCounts.offerToHired)} hires with ${formatCount(funnel?.rejectedCount)} total rejections recorded.`,
      ]}
      metrics={[
        {
          label: "Applied volume",
          value: formatCount(applied?.count),
          trend: applied ? `${formatPercent(applied.conversionFromApplied)} of funnel start` : "--",
          body: "Top-of-funnel intake sets the baseline width for the full hiring pipeline.",
        },
        {
          label: "Screening conversion",
          value: formatPercent(screening?.conversionFromPrevious),
          trend: screening ? `${formatCount(screening.dropOffFromPrevious)} dropped before screening` : "--",
          body: "This shows how much early candidate volume turns into recruiter review activity.",
        },
        {
          label: "Interview conversion",
          value: formatPercent(interview?.conversionFromPrevious),
          trend: interview ? `${formatCount(interview.count)} reached interview` : "--",
          body: "Interview progression is one of the clearest signals of mid-funnel quality.",
        },
        {
          label: "Offer to hire",
          value: formatPercent(hired?.conversionFromPrevious),
          trend: hired ? `${formatCount(hired.count)} hires` : "--",
          body: "Late-stage close rate helps show whether final decisions are turning into accepted hires.",
        },
        {
          label: "Top-performing job",
          value: topJob ? formatCount(topJob.totals.applications) : "--",
          trend: topJob ? `${topJob.ranking.label} • ${formatPercent(topJob.conversion.interviewRate)}` : "--",
          body: "Job performance combines application volume with stage progress to surface the roles moving best.",
        },
      ]}
      primaryItems={[
        ...(jobsAnalytics?.items.map((job) => ({
          title: job.title,
          meta: `${formatCount(job.totals.applications)} applications, ${formatCount(job.stageProgress[2]?.count)} reached interview, ${formatPercent(job.conversion.hiredRate)} hired rate.`,
          pill: job.ranking.label,
        })) ?? []),
        ...((jobsAnalytics?.items.length ?? 0) === 0 ? [
          {
            title: "Job analytics pending",
            meta: "Applications per job and stage progress will appear here once live metrics load.",
            pill: "Pending",
          },
        ] : []),
      ]}
      secondaryItems={[
        {
          title: "Pre-screening drop-off",
          meta: `${formatCount(funnel?.summary.dropOffCounts.preScreening)} candidates did not make it into screening.`,
          pill: "Drop-off",
        },
        {
          title: "Post-screening drop-off",
          meta: `${formatCount(funnel?.summary.dropOffCounts.postScreening)} candidates fell out between screening and interview.`,
          pill: "Drop-off",
        },
        {
          title: "Top-performing jobs",
          meta: jobsAnalytics?.items.length
            ? jobsAnalytics.items
              .slice(0, 3)
              .map((job) => `${job.title} (${formatCount(job.totals.applications)})`)
              .join(", ")
            : "Top-performing jobs will appear here once live metrics load.",
          pill: "Jobs",
        },
      ]}
      title="Make recruiter performance easier to read"
    />
  );
}

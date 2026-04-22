"use client";

import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardFunnel } from "@/hooks/useDashboardFunnel";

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
  const [applied, screening, interview, offer, hired] = funnel?.stages ?? [];

  return (
    <DashboardPageTemplate
      accentLabel={isLoading ? "Loading" : error ? "Attention" : "Funnel live"}
      description={
        error
          ? error
          : "Read stage conversion counts and funnel drop-off in the same recruiter shell used for day-to-day hiring work."
      }
      highlights={[
        `Applied to screening: ${formatCount(funnel?.summary.stageConversionCounts.appliedToScreening)} candidates advanced.`,
        `Screening to interview: ${formatCount(funnel?.summary.stageConversionCounts.screeningToInterview)} candidates reached interviews.`,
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
      ]}
      primaryItems={
        funnel?.stages.map((stage) => ({
          title: `${formatStageLabel(stage.stage)} stage`,
          meta: `${formatCount(stage.count)} candidates, ${formatPercent(stage.conversionFromApplied)} of applied, ${formatPercent(stage.visualization.widthPercent)} relative funnel width.`,
          pill: `${formatPercent(stage.conversionFromPrevious ?? stage.conversionFromApplied)}`,
        })) ?? [
          {
            title: "Applied stage",
            meta: "Funnel analytics will appear here once live metrics load.",
            pill: "Pending",
          },
        ]
      }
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
          title: "Visualization ceiling",
          meta: `${formatCount(funnel?.summary.maxStageCount)} candidates define the widest stage for chart scaling.`,
          pill: "Scale",
        },
      ]}
      title="Make recruiter performance easier to read"
    />
  );
}

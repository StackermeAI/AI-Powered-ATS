import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardAnalyticsPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Analytics"
      description="This recruiter shell keeps the reporting view in the same rhythm as jobs, candidates, and applications."
      highlights={[
        "Top funnel volume is healthy, but interview conversion is the sharper story this week.",
        "Referral candidates continue to outperform job board inbound.",
        "Recruiter responsiveness is strongest on engineering and design roles.",
      ]}
      metrics={[
        {
          label: "Time to screen",
          value: "2.3d",
          trend: "-0.4d",
          body: "Screen responsiveness is one of the clearest signals of recruiter operating health.",
        },
        {
          label: "Interview conversion",
          value: "37%",
          trend: "+5%",
          body: "Conversion is trending up as the team narrows sourcing toward stronger channels.",
        },
        {
          label: "Offer acceptance",
          value: "78%",
          trend: "Stable",
          body: "Late-stage health remains visible so recruiter effort matches closing risk.",
        },
      ]}
      primaryItems={[
        {
          title: "Referral source quality",
          meta: "Strongest conversion from screening to interview this month.",
          pill: "Top source",
        },
        {
          title: "Engineering recruiter response time",
          meta: "Fastest touchpoint cadence across all active pods.",
          pill: "Fast",
        },
        {
          title: "Stage friction",
          meta: "Offer-to-hired remains the narrowest point in the funnel.",
          pill: "Watch",
        },
      ]}
      secondaryItems={[
        {
          title: "Dashboard shell ready",
          meta: "Protected pages give analytics a stable home even before live charts land.",
          pill: "Shell",
        },
        {
          title: "Cross-page context",
          meta: "Recruiters can move from a metric to jobs or applications without losing orientation.",
          pill: "Nav",
        },
        {
          title: "Next build layer",
          meta: "This page is ready for real API-driven metrics once the frontend hooks mature.",
          pill: "Next",
        },
      ]}
      title="Make recruiter performance easier to read"
    />
  );
}

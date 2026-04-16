import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardCandidatesPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Candidates"
      description="Browse candidate flow by organization, source quality, and readiness for recruiter follow-up."
      highlights={[
        "Eight new candidates were added to the org in the last 48 hours.",
        "Four profiles need a recruiter decision before manager review.",
        "Referral quality is outperforming inbound applications again.",
      ]}
      metrics={[
        {
          label: "New profiles",
          value: "18",
          trend: "+7 today",
          body: "The shell keeps candidate intake visible so recruiter follow-up stays timely.",
        },
        {
          label: "Review backlog",
          value: "11",
          trend: "Shrinking",
          body: "Backlog visibility helps recruiters rebalance effort before high-signal candidates cool off.",
        },
        {
          label: "Referral share",
          value: "42%",
          trend: "Best source",
          body: "Source signal makes it easier to prioritize where the next outreach effort goes.",
        },
      ]}
      primaryItems={[
        {
          title: "Rina Solis",
          meta: "New referral mapped to Platform Designer and ready for screen review.",
          pill: "Referral",
        },
        {
          title: "Elliot Tan",
          meta: "Strong full-stack fit with a profile waiting on recruiter notes.",
          pill: "Needs review",
        },
        {
          title: "Khadija Noor",
          meta: "Operations candidate with fast-moving manager interest.",
          pill: "Momentum",
        },
      ]}
      secondaryItems={[
        {
          title: "Resume intake",
          meta: "Latest resumes are landing under the candidate detail view.",
          pill: "Resume",
        },
        {
          title: "Org filter",
          meta: "Candidate pages stay scoped to the recruiter organization context.",
          pill: "Scoped",
        },
        {
          title: "Follow-up rhythm",
          meta: "Same-day recruiter outreach is strongest for referred candidates.",
          pill: "Pace",
        },
      ]}
      title="Keep candidate flow visible and easy to act on"
    />
  );
}

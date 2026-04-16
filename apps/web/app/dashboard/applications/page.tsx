import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardApplicationsPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Applications"
      description="Track the stage pipeline, spot stalled applications, and keep hired or rejected outcomes explicit."
      highlights={[
        "Nine applications are currently in screening.",
        "Three offer-stage candidates need recruiter coordination today.",
        "Terminal outcomes stay locked once a candidate is hired or rejected.",
      ]}
      metrics={[
        {
          label: "In screening",
          value: "9",
          trend: "Most active",
          body: "Stage visibility helps recruiters spot where decision-making needs a nudge.",
        },
        {
          label: "Offer stage",
          value: "3",
          trend: "2 close",
          body: "Late-stage applications are surfaced quickly so offers do not drift.",
        },
        {
          label: "Terminal states",
          value: "14",
          trend: "Stable",
          body: "Hired and rejected applications remain visible as final outcomes in the shell.",
        },
      ]}
      primaryItems={[
        {
          title: "Priya Raman -> Senior Backend Engineer",
          meta: "Offer-stage candidate waiting on recruiter closeout.",
          pill: "Offer",
        },
        {
          title: "Noah Kim -> Platform Designer",
          meta: "Interview debrief landed and stage update is due.",
          pill: "Interview",
        },
        {
          title: "Jules Martin -> Ops Lead",
          meta: "Rejected yesterday and now locked as terminal.",
          pill: "Rejected",
        },
      ]}
      secondaryItems={[
        {
          title: "Default pipeline",
          meta: "Applied, Screening, Interview, Offer, Hired, Rejected.",
          pill: "Stages",
        },
        {
          title: "Apply-to-job flow",
          meta: "Candidate-to-job linking is already wired in the backend.",
          pill: "Linking",
        },
        {
          title: "Filter readiness",
          meta: "The shell is ready for application stage and role filters next.",
          pill: "Next step",
        },
      ]}
      title="Run the application pipeline without losing the narrative"
    />
  );
}

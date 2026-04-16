import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Today"
      description="Keep the recruiter team pointed at the roles, stages, and conversations most likely to move hiring forward this week."
      highlights={[
        "Three engineering roles are ready for recruiter outreach.",
        "Two late-stage applications need stage decisions today.",
        "One hiring manager loop is at risk of slipping by 24 hours.",
      ]}
      metrics={[
        {
          label: "Open roles",
          value: "12",
          trend: "+3 this week",
          body: "Role count is climbing, so the shell puts jobs and applications one click apart.",
        },
        {
          label: "Active candidates",
          value: "148",
          trend: "68 in motion",
          body: "Candidate flow stays visible so recruiters can balance sourcing with conversion.",
        },
        {
          label: "Stage movement",
          value: "26",
          trend: "9 today",
          body: "Fast stage updates help spot where interviews or offers are stalling.",
        },
      ]}
      primaryItems={[
        {
          title: "Senior Backend Engineer",
          meta: "Needs recruiter review before publish and manager sync.",
          pill: "Needs action",
        },
        {
          title: "Priya Raman application",
          meta: "Offer-ready profile waiting on final recruiter notes.",
          pill: "Late stage",
        },
        {
          title: "Design Systems candidate batch",
          meta: "New referrals added and ready for first-pass screening.",
          pill: "Fresh intake",
        },
      ]}
      secondaryItems={[
        {
          title: "Interview calendar pressure",
          meta: "Three loops cluster on Thursday afternoon.",
          pill: "Schedule",
        },
        {
          title: "Application quality signal",
          meta: "Screening-to-interview conversion is up compared with last week.",
          pill: "Quality",
        },
        {
          title: "Recruiter navigation shell",
          meta: "Jobs, candidates, applications, interviews, and analytics are all protected pages.",
          pill: "UX",
        },
      ]}
      title="Run recruiting from one clear operating view"
    />
  );
}

import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardJobsPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Jobs"
      description="Manage open roles, publishing status, and recruiter attention without leaving the dashboard shell."
      highlights={[
        "Five draft roles are waiting for final job description polish.",
        "Two published jobs need fresh candidate sourcing this afternoon.",
        "One operations role should be unpublished after the final onsite.",
      ]}
      metrics={[
        {
          label: "Draft roles",
          value: "5",
          trend: "2 ready now",
          body: "The shell keeps draft and published roles side by side for quicker recruiter decisions.",
        },
        {
          label: "Published roles",
          value: "7",
          trend: "4 urgent",
          body: "Published roles stay visible so sourcing urgency is obvious from the jobs tab.",
        },
        {
          label: "Hiring managers aligned",
          value: "89%",
          trend: "Up 6%",
          body: "Clear role setup reduces handoff friction once applications start stacking up.",
        },
      ]}
      primaryItems={[
        {
          title: "Platform Designer",
          meta: "Draft role with strong intake notes and pending publish review.",
          pill: "Draft",
        },
        {
          title: "Revenue Operations Lead",
          meta: "Pipeline nearing completion, role may close this week.",
          pill: "Close soon",
        },
        {
          title: "Full Stack Engineer",
          meta: "Highest inbound volume and most recruiter screening work.",
          pill: "Hot role",
        },
      ]}
      secondaryItems={[
        {
          title: "Publish cadence",
          meta: "Tuesday and Thursday launches are getting the best candidate response.",
          pill: "Timing",
        },
        {
          title: "Role aging",
          meta: "One design role has been live for more than 30 days.",
          pill: "Aging",
        },
        {
          title: "Intake quality",
          meta: "Manager notes are strongest on engineering and product roles this sprint.",
          pill: "Notes",
        },
      ]}
      title="Keep job creation and publishing organized"
    />
  );
}

import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardInterviewsPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Interviews"
      description="Give recruiters a clear place to coordinate loops, identify schedule risk, and keep debriefs moving."
      highlights={[
        "Interview scheduling will appear here as candidates move through the pipeline.",
        "Debrief follow-up and hiring manager feedback can be tracked from this workspace.",
        "Use this page to keep upcoming loops and candidate communication visible.",
      ]}
      metrics={[
        {
          label: "Upcoming loops",
          value: "0",
          trend: "No scheduled loops",
          body: "Interview scheduling will populate after candidates are advanced into interview stages.",
        },
        {
          label: "Pending debriefs",
          value: "0",
          trend: "No open debriefs",
          body: "Debrief requests and feedback follow-up will appear here when interviews are active.",
        },
        {
          label: "On-time feedback",
          value: "N/A",
          trend: "Awaiting activity",
          body: "Feedback timing can be measured once interview feedback has been submitted.",
        },
      ]}
      primaryItems={[]}
      secondaryItems={[
        {
          title: "Schedule readiness",
          meta: "Upcoming loops will be listed after interview scheduling is connected.",
          pill: "Setup",
        },
        {
          title: "Feedback tracking",
          meta: "Debrief status and pending reviewer feedback can live in this view.",
          pill: "Flow",
        },
        {
          title: "Recruiter role",
          meta: "Navigation keeps interviews beside applications for fast context switching.",
          pill: "Flow",
        },
      ]}
      title="Coordinate interviews without losing momentum"
    />
  );
}

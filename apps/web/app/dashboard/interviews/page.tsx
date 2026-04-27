import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardInterviewsPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Interviews"
      description="Coordinate loops, identify schedule risk, and keep debriefs moving once interview activity is available."
      highlights={[
        "No scheduled interviews are available yet.",
        "Debrief follow-up will appear after interview loops are created.",
        "Scheduling risk signals will populate from live interview activity.",
      ]}
      metrics={[
        {
          label: "Upcoming loops",
          value: "0",
          trend: "None scheduled",
          body: "Interview scheduling metrics will appear here when loops are booked.",
        },
        {
          label: "Pending debriefs",
          value: "0",
          trend: "No pending feedback",
          body: "Debrief status will update after interview feedback is requested.",
        },
        {
          label: "On-time feedback",
          value: "--",
          trend: "Awaiting activity",
          body: "Feedback timeliness will be calculated once interview data exists.",
        },
      ]}
      primaryItems={[
        {
          title: "No interview focus items",
          meta: "Interview loops, feedback requests, and candidate follow-ups will appear here.",
          pill: "Empty",
        },
      ]}
      secondaryItems={[
        {
          title: "Interview radar is empty",
          meta: "Live scheduling and feedback signals will appear when interview workflows are connected.",
          pill: "Empty",
        },
      ]}
      title="Coordinate interviews from live activity"
    />
  );
}

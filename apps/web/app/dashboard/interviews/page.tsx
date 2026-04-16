import { DashboardPageTemplate } from "@/components/dashboard/dashboard-page-template";

export default function DashboardInterviewsPage() {
  return (
    <DashboardPageTemplate
      accentLabel="Interviews"
      description="Give recruiters a clear place to coordinate loops, identify schedule risk, and keep debriefs moving."
      highlights={[
        "Thursday has the heaviest interview load this week.",
        "Two debriefs are still missing hiring manager feedback.",
        "Candidate experience risk climbs fastest when scheduling spans more than five days.",
      ]}
      metrics={[
        {
          label: "Upcoming loops",
          value: "14",
          trend: "5 today",
          body: "Interview scheduling is visible here even before the richer interview UI lands.",
        },
        {
          label: "Pending debriefs",
          value: "4",
          trend: "Needs attention",
          body: "Debrief lag is one of the fastest ways to lose candidate momentum.",
        },
        {
          label: "On-time feedback",
          value: "81%",
          trend: "+4%",
          body: "The shell keeps recruiters focused on follow-through, not just scheduling.",
        },
      ]}
      primaryItems={[
        {
          title: "Backend Engineer onsite loop",
          meta: "Panel booked, recruiter still needs one interviewer confirmation.",
          pill: "Schedule",
        },
        {
          title: "Platform Designer debrief",
          meta: "Feedback missing from two panelists.",
          pill: "Debrief",
        },
        {
          title: "Operations Lead screen",
          meta: "Candidate requested earlier times and recruiter follow-up is due.",
          pill: "Candidate",
        },
      ]}
      secondaryItems={[
        {
          title: "Loop density",
          meta: "Thursday afternoons are now the busiest block for the org.",
          pill: "Load",
        },
        {
          title: "Interview quality",
          meta: "Shorter debrief latency is improving stage confidence.",
          pill: "Signal",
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

import { JobDetailsPage } from "@/components/jobs/job-details-page";

type DashboardJobDetailsPageProps = {
  params: Promise<{
    jobId: string;
  }>;
};

export default async function DashboardJobDetailsPage({
  params,
}: DashboardJobDetailsPageProps) {
  const { jobId } = await params;

  return <JobDetailsPage jobId={jobId} />;
}

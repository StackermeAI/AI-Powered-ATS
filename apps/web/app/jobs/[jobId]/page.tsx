import { PublicJobDetailsPage } from "@/components/jobs/public-job-details-page";

type PublicJobDetailsRouteProps = {
  params: Promise<{
    jobId: string;
  }>;
};

export default async function PublicJobDetailsRoute({ params }: PublicJobDetailsRouteProps) {
  const { jobId } = await params;

  return <PublicJobDetailsPage jobId={jobId} />;
}

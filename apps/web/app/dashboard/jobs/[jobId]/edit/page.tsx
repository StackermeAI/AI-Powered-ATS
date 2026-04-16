import { EditJobPage } from "@/components/jobs/edit-job-page";

type DashboardEditJobPageProps = {
  params: Promise<{
    jobId: string;
  }>;
};

export default async function DashboardEditJobPage({ params }: DashboardEditJobPageProps) {
  const { jobId } = await params;

  return <EditJobPage jobId={jobId} />;
}

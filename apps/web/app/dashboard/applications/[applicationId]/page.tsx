import { ApplicationDetailPage } from "@/components/applications/application-detail-page";

type DashboardApplicationDetailPageProps = {
  params: Promise<{
    applicationId: string;
  }>;
};

export default async function DashboardApplicationDetailPage({
  params,
}: DashboardApplicationDetailPageProps) {
  const { applicationId } = await params;

  return <ApplicationDetailPage applicationId={applicationId} />;
}

import { CandidateDetailPage } from "@/components/candidates/candidate-detail-page";

type DashboardCandidateDetailPageProps = {
  params: Promise<{
    candidateId: string;
  }>;
};

export default async function DashboardCandidateDetailPage({
  params,
}: DashboardCandidateDetailPageProps) {
  const { candidateId } = await params;

  return <CandidateDetailPage candidateId={candidateId} />;
}

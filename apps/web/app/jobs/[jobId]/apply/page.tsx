import { PublicApplyPage } from "@/components/jobs/public-apply-page";

type ApplyPageProps = {
  params: Promise<{
    jobId: string;
  }>;
};

export default async function ApplyPage({ params }: ApplyPageProps) {
  const { jobId } = await params;

  return <PublicApplyPage jobId={jobId} />;
}

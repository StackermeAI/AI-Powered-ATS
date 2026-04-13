type ApplyPageProps = {
  params: {
    jobId: string;
  };
};

export default function ApplyPage({ params }: ApplyPageProps) {
  return <main>Apply for job {params.jobId}</main>;
}

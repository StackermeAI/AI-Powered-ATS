"use client";

import { StageBadge } from "@/components/shared";
import { type JobStatus } from "@/lib/jobs";

type JobStatusPillProps = {
  status: JobStatus;
};

export function JobStatusPill({ status }: JobStatusPillProps) {
  return <StageBadge status={status} type="job" />;
}

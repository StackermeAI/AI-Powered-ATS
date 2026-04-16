"use client";

import { formatJobStatus, type JobStatus } from "@/lib/jobs";

type JobStatusPillProps = {
  status: JobStatus;
};

export function JobStatusPill({ status }: JobStatusPillProps) {
  return (
    <span className={`job-status-pill status-${status.toLowerCase()}`}>
      {formatJobStatus(status)}
    </span>
  );
}

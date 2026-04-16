"use client";

import { formatApplicationStatus, type ApplicationStatus } from "@/lib/applications";

type ApplicationStatusPillProps = {
  status: ApplicationStatus;
};

export function ApplicationStatusPill({ status }: ApplicationStatusPillProps) {
  return (
    <span className={`application-status-pill status-${status.toLowerCase()}`}>
      {formatApplicationStatus(status)}
    </span>
  );
}

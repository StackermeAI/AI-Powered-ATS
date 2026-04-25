"use client";

import { StageBadge } from "@/components/shared";
import { type ApplicationStatus } from "@/lib/applications";

type ApplicationStatusPillProps = {
  status: ApplicationStatus;
};

export function ApplicationStatusPill({ status }: ApplicationStatusPillProps) {
  return <StageBadge status={status} type="application" />;
}

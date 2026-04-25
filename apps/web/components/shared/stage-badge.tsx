import type { ApplicationStatus } from "@/lib/applications";
import type { JobStatus } from "@/lib/jobs";
import { formatApplicationStatus } from "@/lib/applications";
import { formatJobStatus } from "@/lib/jobs";

type StageBadgeProps =
  | {
      type: "application";
      status: ApplicationStatus;
    }
  | {
      type: "job";
      status: JobStatus;
    };

export function StageBadge(props: StageBadgeProps) {
  const status = props.status.toLowerCase();
  const label =
    props.type === "application"
      ? formatApplicationStatus(props.status)
      : formatJobStatus(props.status);

  return <span className={`ui-stage-badge ui-stage-${status}`}>{label}</span>;
}


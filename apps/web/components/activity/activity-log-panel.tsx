"use client";

import { Badge, Card, PageHeader } from "@/components/shared";
import { useActivityLogs } from "@/hooks/useActivityLogs";
import {
  formatActivityActor,
  formatActivityDate,
  formatActivityDescription,
  formatActivityHeadline,
  formatActivityRelativeTime,
  formatActivityVisibility,
  type ListActivityLogsInput,
} from "@/lib/activity";

type ActivityLogPanelProps = ListActivityLogsInput & {
  title?: string;
  description?: string;
  refreshKey?: number;
};

export function ActivityLogPanel({
  applicationId,
  candidateId,
  title = "Activity log",
  description = "Track recruiter-visible actions so the team can see how this record is moving.",
  refreshKey = 0,
}: ActivityLogPanelProps) {
  const { activityLogs, isLoading, error } = useActivityLogs(
    { candidateId, applicationId },
    refreshKey,
  );

  return (
    <Card as="section" className="workflow-card">
      <PageHeader
        description={description}
        meta={<Badge tone="info">{activityLogs.length} events</Badge>}
        title={title}
      />

      {error ? <div className="job-form-error">{error}</div> : null}

      {isLoading && activityLogs.length === 0 ? (
        <div className="candidate-empty-note">Loading recruiter activity.</div>
      ) : activityLogs.length === 0 ? (
        <div className="candidate-empty-note">
          No activity has been recorded for this record yet.
        </div>
      ) : (
        <div className="activity-log-list">
          {activityLogs.map((activityLog) => (
            <Card as="article" className="activity-log-card" key={activityLog.id}>
              <div className="activity-log-top">
                <div>
                  <div className="activity-log-title-row">
                    <strong>{formatActivityHeadline(activityLog)}</strong>
                    <Badge tone="accent" className="activity-log-pill">
                      {formatActivityVisibility(activityLog.visibility)}
                    </Badge>
                  </div>
                  <div className="activity-log-meta">
                    <span>{formatActivityActor(activityLog.actor)}</span>
                    <span>{activityLog.actor ? activityLog.actor.role.toLowerCase() : "system"}</span>
                  </div>
                </div>
                <div className="notes-card-timestamp">
                  <span>{formatActivityRelativeTime(activityLog.createdAt)}</span>
                  <span>{formatActivityDate(activityLog.createdAt)}</span>
                </div>
              </div>

              <p className="activity-log-summary">{formatActivityDescription(activityLog)}</p>
            </Card>
          ))}
        </div>
      )}
    </Card>
  );
}

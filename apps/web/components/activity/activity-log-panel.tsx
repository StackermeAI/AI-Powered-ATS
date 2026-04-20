"use client";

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
    <section className="section-card">
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <span className="section-badge">{activityLogs.length} events</span>
      </div>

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
            <article className="activity-log-card" key={activityLog.id}>
              <div className="activity-log-top">
                <div>
                  <div className="activity-log-title-row">
                    <strong>{formatActivityHeadline(activityLog)}</strong>
                    <span className="activity-log-pill">
                      {formatActivityVisibility(activityLog.visibility)}
                    </span>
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
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

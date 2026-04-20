"use client";

import {
  formatActivityActor,
  formatActivityDate,
  formatActivityRelativeTime,
  type ActivityLog,
} from "@/lib/activity";
import {
  formatApplicationDate,
  formatApplicationStatus,
  type ApplicationDetail,
} from "@/lib/applications";
import { useActivityLogs } from "@/hooks/useActivityLogs";

type ApplicationStatusHistoryProps = {
  application: ApplicationDetail;
  refreshKey?: number;
};

type StatusHistoryEntry = {
  id: string;
  createdAt: string;
  actor: ActivityLog["actor"];
  toStatus: ApplicationDetail["status"];
  fromStatus: ApplicationDetail["status"] | null;
  source: "recorded" | "derived";
  summary: string;
};

function buildStatusHistoryEntries(
  application: ApplicationDetail,
  activityLogs: ActivityLog[],
): StatusHistoryEntry[] {
  const stageLogs = activityLogs
    .filter((activityLog): activityLog is Extract<ActivityLog, { type: "APPLICATION_STAGE_CHANGED" }> =>
      activityLog.type === "APPLICATION_STAGE_CHANGED",
    )
    .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime());

  const entries: StatusHistoryEntry[] = stageLogs.map((activityLog) => ({
    id: activityLog.id,
    createdAt: activityLog.createdAt,
    actor: activityLog.actor,
    fromStatus: activityLog.metadata.fromStatus,
    toStatus: activityLog.metadata.toStatus,
    source: "recorded" as const,
    summary:
      activityLog.metadata.fromStatus === activityLog.metadata.toStatus
        ? `Entered ${formatApplicationStatus(activityLog.metadata.toStatus)}`
        : `${formatApplicationStatus(activityLog.metadata.fromStatus)} to ${formatApplicationStatus(activityLog.metadata.toStatus)}`,
  }));

  const hasInitialAppliedEntry = entries.some(
    (entry) => entry.fromStatus === "APPLIED" && entry.toStatus === "APPLIED",
  );

  if (!hasInitialAppliedEntry) {
    entries.unshift({
      id: `derived-applied-${application.id}`,
      createdAt: application.appliedAt,
      actor: null,
      fromStatus: null,
      toStatus: "APPLIED",
      source: "derived",
      summary: "Application submitted",
    });
  }

  const latestRecordedStage = entries[entries.length - 1]?.toStatus ?? "APPLIED";

  if (latestRecordedStage !== application.status) {
    entries.push({
      id: `derived-current-${application.id}-${application.status}`,
      createdAt: application.updatedAt,
      actor: null,
      fromStatus: latestRecordedStage,
      toStatus: application.status,
      source: "derived",
      summary: `Current stage snapshot: ${formatApplicationStatus(application.status)}`,
    });
  }

  return entries.sort(
    (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
}

export function ApplicationStatusHistory({
  application,
  refreshKey = 0,
}: ApplicationStatusHistoryProps) {
  const { activityLogs, isLoading, error } = useActivityLogs(
    { applicationId: application.id, candidateId: application.candidate.id },
    refreshKey,
  );
  const entries = buildStatusHistoryEntries(application, activityLogs);

  return (
    <section className="section-card">
      <div className="section-heading">
        <div>
          <h2>Status history</h2>
          <p>Track how this application has moved through the pipeline over time.</p>
        </div>
        <span className="section-badge">{entries.length} events</span>
      </div>

      {error ? <div className="job-form-error">{error}</div> : null}

      {isLoading && entries.length === 0 ? (
        <div className="candidate-empty-note">Loading stage timeline.</div>
      ) : (
        <>
          <div className="status-history-list">
            {entries.map((entry, index) => (
              <article className="status-history-card" key={entry.id}>
                <div className="status-history-marker">
                  <span className="status-history-index">{index + 1}</span>
                </div>
                <div className="status-history-content">
                  <div className="status-history-top">
                    <div>
                      <strong>{formatApplicationStatus(entry.toStatus)}</strong>
                      <div className="activity-log-meta">
                        <span>{entry.summary}</span>
                        <span>{formatActivityActor(entry.actor)}</span>
                        <span>{formatActivityRelativeTime(entry.createdAt)}</span>
                      </div>
                    </div>
                    <div className="notes-card-timestamp">
                      <span>{formatActivityDate(entry.createdAt)}</span>
                      <span>
                        {entry.source === "recorded"
                          ? "Recorded movement"
                          : "Derived from application record"}
                      </span>
                    </div>
                  </div>

                  <p className="status-history-summary">
                    {entry.fromStatus === null || entry.fromStatus === entry.toStatus
                      ? `Entered ${formatApplicationStatus(entry.toStatus)} on ${formatApplicationDate(entry.createdAt)}.`
                      : `Moved from ${formatApplicationStatus(entry.fromStatus)} to ${formatApplicationStatus(entry.toStatus)} on ${formatApplicationDate(entry.createdAt)}.`}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="candidate-empty-note">
            Applied {formatApplicationDate(application.appliedAt)}. Current stage:{" "}
            {formatApplicationStatus(application.status)}.
            {activityLogs.some((activityLog) => activityLog.type === "APPLICATION_STAGE_CHANGED")
              ? ""
              : " Earlier stage movements were not recorded for this application before status history tracking was added."}
          </div>
        </>
      )}
    </section>
  );
}

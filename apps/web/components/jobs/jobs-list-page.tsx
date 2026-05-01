"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DashboardFilterBar } from "@/components/dashboard/dashboard-filter-bar";
import { Badge, Button, Card, DataStateCard, PageHeader } from "@/components/shared";
import { useApplications } from "@/hooks/useApplications";
import {
  formatApplicationScore,
  formatApplicationStatus,
  type ApplicationDetail,
} from "@/lib/applications";
import {
  DASHBOARD_DATE_RANGE_OPTIONS,
  formatDashboardDateRangeLabel,
  matchesDashboardDateRange,
  type DashboardDateRange,
} from "@/lib/dashboard-filters";
import {
  formatEmploymentType,
  formatRelativeUpdate,
  getJobPublishReadiness,
  type JobStatus,
} from "@/lib/jobs";
import { useJobs } from "@/hooks/useJobs";
import { JobStatusPill } from "./job-status-pill";

const statusFilterOptions: Array<"ALL" | JobStatus> = ["ALL", "DRAFT", "PUBLISHED", "CLOSED"];
const jobsDisplayOptions = ["table", "cards"] as const;
const jobsSavedViews = ["ALL", "NEEDS_REVIEW", "STALE_DRAFTS"] as const;

type JobsDisplayOption = (typeof jobsDisplayOptions)[number];
type JobsSavedView = (typeof jobsSavedViews)[number];

function isStaleJob(timestamp: string) {
  const hoursSinceUpdate = (Date.now() - new Date(timestamp).getTime()) / (1000 * 60 * 60);
  return hoursSinceUpdate > 72;
}

export function JobsListPage() {
  const { jobs, isLoading, setJobStatus } = useJobs();
  const { applications } = useApplications();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | JobStatus>("ALL");
  const [dateRange, setDateRange] = useState<DashboardDateRange>("ALL");
  const [displayMode, setDisplayMode] = useState<JobsDisplayOption>("table");
  const [savedView, setSavedView] = useState<JobsSavedView>("ALL");
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [statusErrorByJobId, setStatusErrorByJobId] = useState<Record<string, string>>({});

  const normalizedSearch = searchValue.trim().toLowerCase();

  const filteredJobs = jobs.filter((job) => {
    const matchesStatus = statusFilter === "ALL" ? true : job.status === statusFilter;
    const matchesDateRange = matchesDashboardDateRange(job.updatedAt, dateRange);
    const publishReadiness = getJobPublishReadiness(job);
    const matchesSavedView =
      savedView === "ALL"
        ? true
        : savedView === "NEEDS_REVIEW"
          ? job.status === "DRAFT" && !publishReadiness.isReady
          : job.status === "DRAFT" && isStaleJob(job.updatedAt);
    const matchesSearch =
      !normalizedSearch ||
      job.title.toLowerCase().includes(normalizedSearch) ||
      job.department?.toLowerCase().includes(normalizedSearch) ||
      job.location?.toLowerCase().includes(normalizedSearch);

    return matchesStatus && matchesDateRange && matchesSavedView && matchesSearch;
  });

  const publishedCount = jobs.filter((job) => job.status === "PUBLISHED").length;
  const draftCount = jobs.filter((job) => job.status === "DRAFT").length;
  const locationCount = new Set(jobs.map((job) => job.location).filter(Boolean)).size;
  const freshUpdates = jobs.filter((job) => {
    const hoursSinceUpdate = (Date.now() - new Date(job.updatedAt).getTime()) / (1000 * 60 * 60);
    return hoursSinceUpdate <= 72;
  }).length;
  const candidateCountByJobId = useMemo(() => {
    const nextCounts = new Map<string, Set<string>>();

    for (const application of applications) {
      const candidateIds = nextCounts.get(application.job.id) ?? new Set<string>();
      candidateIds.add(application.candidate.id);
      nextCounts.set(application.job.id, candidateIds);
    }

    return nextCounts;
  }, [applications]);
  const applicationsByJobId = useMemo(() => {
    const nextMap = new Map<string, ApplicationDetail[]>();

    for (const application of applications) {
      const jobApplications = nextMap.get(application.job.id) ?? [];
      jobApplications.push(application);
      nextMap.set(application.job.id, jobApplications);
    }

    for (const [jobId, jobApplications] of nextMap.entries()) {
      nextMap.set(
        jobId,
        [...jobApplications].sort(
          (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
        ),
      );
    }

    return nextMap;
  }, [applications]);
  const previewJob = previewJobId ? jobs.find((job) => job.id === previewJobId) ?? null : null;

  async function handleStatusToggle(jobId: string, nextStatus: JobStatus) {
    setStatusErrorByJobId((current) => {
      const nextErrors = { ...current };
      delete nextErrors[jobId];
      return nextErrors;
    });
    setBusyJobId(jobId);

    try {
      await setJobStatus(jobId, nextStatus);
    } catch (error) {
      setStatusErrorByJobId((current) => ({
        ...current,
        [jobId]:
          error instanceof Error
            ? error.message
            : "We could not update this job status right now.",
      }));
    } finally {
      setBusyJobId(null);
    }
  }

  function clearFilters() {
    setSearchValue("");
    setStatusFilter("ALL");
    setDateRange("ALL");
    setSavedView("ALL");
  }

  const activeFilters = [
    ...(savedView !== "ALL"
      ? [
          {
            key: "saved-view",
            label: savedView === "NEEDS_REVIEW" ? "View: Needs Review" : "View: Stale Drafts",
            onRemove: () => setSavedView("ALL"),
          },
        ]
      : []),
    ...(searchValue.trim()
      ? [{ key: "search", label: `Search: ${searchValue.trim()}`, onRemove: () => setSearchValue("") }]
      : []),
    ...(statusFilter !== "ALL"
      ? [{ key: "status", label: `Status: ${statusFilter.toLowerCase()}`, onRemove: () => setStatusFilter("ALL") }]
      : []),
    ...(dateRange !== "ALL"
      ? [
          {
            key: "date",
            label: `Updated: ${formatDashboardDateRangeLabel(dateRange)}`,
            onRemove: () => setDateRange("ALL"),
          },
        ]
      : []),
  ];

  return (
    <div className="dashboard-page jobs-page">
      <Card as="section" className="workflow-card">
        <PageHeader
          actions={
          <div className="workflow-actions">
            <Button href="/dashboard/jobs/new">
              Create a job
            </Button>
            <Button href="/dashboard" variant="secondary">
              Overview
            </Button>
          </div>
          }
          description="Status, ownership, locations, and recent updates."
          eyebrow="Jobs"
          title="Hiring slate"
        />

        <div className="workflow-summary-pills" aria-label="Jobs summary">
          <Badge className="summary-pill">
            <strong>{filteredJobs.length}</strong>
            <span>showing</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{publishedCount}</strong>
            <span>published</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{draftCount}</strong>
            <span>drafts</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{locationCount}</strong>
            <span>locations</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{freshUpdates}</strong>
            <span>fresh updates</span>
          </Badge>
        </div>

        <DashboardFilterBar
          activeFilters={activeFilters}
          className="jobs-toolbar"
          fields={[
            {
              type: "search",
              key: "search",
              label: "Search roles",
              placeholder: "Search by title, team, or location",
              value: searchValue,
              onChange: setSearchValue,
            },
            {
              type: "select",
              key: "date-range",
              label: "Date range",
              value: dateRange,
              onChange: (value) => setDateRange(value as DashboardDateRange),
              options: DASHBOARD_DATE_RANGE_OPTIONS.map((option) => ({
                label: formatDashboardDateRangeLabel(option),
                value: option,
              })),
            },
            {
              type: "select",
              key: "status",
              label: "Status",
              value: statusFilter,
              onChange: (value) => setStatusFilter(value as "ALL" | JobStatus),
              options: statusFilterOptions.map((option) => ({
                label: option === "ALL" ? "All statuses" : option.toLowerCase(),
                value: option,
              })),
            },
            {
              type: "select",
              key: "display",
              label: "Display",
              value: displayMode,
              onChange: (value) => setDisplayMode(value as JobsDisplayOption),
              options: [
                { label: "Table", value: "table" },
                { label: "Cards", value: "cards" },
              ],
            },
          ]}
          onClearAll={clearFilters}
          resultCount={filteredJobs.length}
          resultLabel="jobs"
          savedViews={[
            {
              key: "needs-review",
              label: "Needs Review",
              description: "Draft roles missing publish requirements.",
              isActive: savedView === "NEEDS_REVIEW",
              onSelect: () => setSavedView(savedView === "NEEDS_REVIEW" ? "ALL" : "NEEDS_REVIEW"),
            },
            {
              key: "stale-drafts",
              label: "Stale Drafts",
              description: "Draft roles without updates in the last 72 hours.",
              isActive: savedView === "STALE_DRAFTS",
              onSelect: () => setSavedView(savedView === "STALE_DRAFTS" ? "ALL" : "STALE_DRAFTS"),
            },
          ]}
        />

        {isLoading ? (
          <DataStateCard
            description="Loading the current jobs list."
            title="Loading jobs"
          />
        ) : filteredJobs.length === 0 ? (
          <DataStateCard
            actionLabel={activeFilters.length > 0 ? "Clear filters" : undefined}
            description={
              activeFilters.length > 0
                ? "Clear filters to return to the full jobs list."
                : "Create a job to start building the hiring slate."
            }
            onAction={activeFilters.length > 0 ? clearFilters : undefined}
            title="No jobs match this view"
          >
            {activeFilters.length === 0 ? (
              <Button href="/dashboard/jobs/new" size="sm">
                Create a job
              </Button>
            ) : null}
          </DataStateCard>
        ) : displayMode === "table" ? (
          <div className="workflow-table-shell">
            <table className="workflow-table">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Status</th>
                  <th scope="col">Department</th>
                  <th scope="col">Location</th>
                  <th scope="col">Candidates</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Actions</th>
                  <th scope="col">Preview</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => {
                  const nextStatus = job.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
                  const nextActionLabel = job.status === "PUBLISHED" ? "Unpublish" : "Publish";
                  const publishReadiness = getJobPublishReadiness(job);
                  const isPublishBlocked = nextStatus === "PUBLISHED" && !publishReadiness.isReady;

                  return (
                    <tr key={job.id}>
                      <td>
                        <Link className="table-primary-link" href={`/dashboard/jobs/${job.id}`}>
                          {job.title}
                        </Link>
                      </td>
                      <td>
                        <JobStatusPill status={job.status} />
                      </td>
                      <td>{job.department ?? "General team"}</td>
                      <td>{job.location ?? "Location flexible"}</td>
                      <td>{candidateCountByJobId.get(job.id)?.size ?? 0}</td>
                      <td>{formatRelativeUpdate(job.updatedAt)}</td>
                      <td>
                        <div className="table-actions">
                          {job.status !== "CLOSED" ? (
                            <Button
                              disabled={busyJobId === job.id || isPublishBlocked}
                              onClick={() => handleStatusToggle(job.id, nextStatus)}
                              size="sm"
                              type="button"
                              variant="secondary"
                            >
                              {busyJobId === job.id ? "Updating..." : nextActionLabel}
                            </Button>
                          ) : null}
                          <Button href={`/dashboard/jobs/${job.id}/edit`} size="sm" variant="secondary">
                            Edit
                          </Button>
                          <Button href={`/dashboard/jobs/${job.id}`} size="sm">
                            View
                          </Button>
                        </div>
                        {statusErrorByJobId[job.id] ? (
                          <div className="table-row-error">{statusErrorByJobId[job.id]}</div>
                        ) : isPublishBlocked ? (
                          <div className="table-row-note">
                            Missing: {publishReadiness.missingItems.map((item) => item.label).join(", ")}.
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <Button onClick={() => setPreviewJobId(job.id)} size="sm" type="button" variant="secondary">
                          Preview
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="job-list">
            {filteredJobs.map((job) => {
              const nextStatus = job.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
              const nextActionLabel = job.status === "PUBLISHED" ? "Unpublish" : "Publish";
              const publishReadiness = getJobPublishReadiness(job);
              const isPublishBlocked = nextStatus === "PUBLISHED" && !publishReadiness.isReady;

              return (
                <Card as="article" className="job-card" key={job.id}>
                  <div className="job-card-header">
                    <div>
                      <h3>{job.title}</h3>
                      <div className="job-card-meta">
                        <span>{job.department ?? "General team"}</span>
                        <span>{job.location ?? "Location flexible"}</span>
                        <span>{formatEmploymentType(job.employmentType)}</span>
                      </div>
                    </div>
                    <JobStatusPill status={job.status} />
                  </div>

                  <p className="job-card-description">{job.description}</p>
                  {statusErrorByJobId[job.id] ? (
                    <div className="job-form-error">{statusErrorByJobId[job.id]}</div>
                  ) : isPublishBlocked ? (
                    <div className="candidate-empty-note">
                      Missing before publish:{" "}
                      {publishReadiness.missingItems.map((item) => item.label).join(", ")}.
                    </div>
                  ) : null}

                  <div className="job-card-footer">
                    <span className="line-item-meta">{formatRelativeUpdate(job.updatedAt)}</span>
                    <div className="job-actions">
                      {job.status !== "CLOSED" ? (
                        <Button
                          disabled={busyJobId === job.id || isPublishBlocked}
                          onClick={() => handleStatusToggle(job.id, nextStatus)}
                          type="button"
                          variant="secondary"
                        >
                          {busyJobId === job.id ? "Updating..." : nextActionLabel}
                        </Button>
                      ) : null}
                      <Button href={`/dashboard/jobs/${job.id}/edit`} variant="secondary">
                        Edit
                      </Button>
                      <Button href={`/dashboard/jobs/${job.id}`}>
                        View details
                      </Button>
                      <Button onClick={() => setPreviewJobId(job.id)} type="button" variant="secondary">
                        Preview
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        {previewJob ? (
          <JobPreviewDrawer
            applications={applicationsByJobId.get(previewJob.id) ?? []}
            candidateCount={candidateCountByJobId.get(previewJob.id)?.size ?? 0}
            job={previewJob}
            onClose={() => setPreviewJobId(null)}
          />
        ) : null}
      </Card>
    </div>
  );
}

type JobPreviewDrawerProps = {
  applications: ApplicationDetail[];
  candidateCount: number;
  job: ReturnType<typeof useJobs>["jobs"][number];
  onClose: () => void;
};

function JobPreviewDrawer({ applications, candidateCount, job, onClose }: JobPreviewDrawerProps) {
  return (
    <aside className="application-pipeline-drawer" aria-label="Job preview">
      <div className="drawer-header">
        <div>
          <Badge tone="info">Job preview</Badge>
          <h3>{job.title}</h3>
          <p>{job.department ?? "General team"} - {job.location ?? "Location flexible"}</p>
        </div>
        <Button onClick={onClose} size="sm" type="button" variant="secondary">
          Close
        </Button>
      </div>

      <div className="application-ai-summary">
        <div className="application-ai-summary-card">
          <span>Status</span>
          <strong>{job.status.toLowerCase()}</strong>
        </div>
        <div className="application-ai-summary-card">
          <span>Candidates</span>
          <strong>{candidateCount}</strong>
        </div>
        <div className="application-ai-summary-card">
          <span>Updated</span>
          <strong>{formatRelativeUpdate(job.updatedAt)}</strong>
        </div>
      </div>

      <div className="drawer-section">
        <span>Role summary</span>
        <p>{job.description}</p>
      </div>

      <div className="application-insight-grid pipeline-drawer-insights">
        <div className="application-insight-card">
          <span>Required skills</span>
          <ul className="application-insight-list">
            {(job.requiredSkills.length > 0 ? job.requiredSkills : ["Required skills are not specified."]).map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </div>
        <div className="application-insight-card">
          <span>Recent applications</span>
          <ul className="application-insight-list">
            {(applications.length > 0
              ? applications.slice(0, 5).map((application) =>
                  `${application.candidate.fullName} - ${formatApplicationStatus(application.status)} - ${formatApplicationScore(application.hybridScore ?? application.score)}`,
                )
              : ["No applications are linked to this job yet."]
            ).map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </div>
      </div>

      <Button href={`/dashboard/jobs/${job.id}`}>Full job detail</Button>
    </aside>
  );
}

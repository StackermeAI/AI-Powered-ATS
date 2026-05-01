"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DashboardFilterBar } from "@/components/dashboard/dashboard-filter-bar";
import { useApplications } from "@/hooks/useApplications";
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

type JobsDisplayOption = (typeof jobsDisplayOptions)[number];

export function JobsListPage() {
  const { jobs, isLoading, setJobStatus } = useJobs();
  const { applications } = useApplications();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | JobStatus>("ALL");
  const [dateRange, setDateRange] = useState<DashboardDateRange>("ALL");
  const [displayMode, setDisplayMode] = useState<JobsDisplayOption>("table");
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [statusErrorByJobId, setStatusErrorByJobId] = useState<Record<string, string>>({});

  const normalizedSearch = searchValue.trim().toLowerCase();

  const filteredJobs = jobs.filter((job) => {
    const matchesStatus = statusFilter === "ALL" ? true : job.status === statusFilter;
    const matchesDateRange = matchesDashboardDateRange(job.updatedAt, dateRange);
    const matchesSearch =
      !normalizedSearch ||
      job.title.toLowerCase().includes(normalizedSearch) ||
      job.department?.toLowerCase().includes(normalizedSearch) ||
      job.location?.toLowerCase().includes(normalizedSearch);

    return matchesStatus && matchesDateRange && matchesSearch;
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

  return (
    <div className="dashboard-page jobs-page">
      <section className="section-card">
        <div className="section-heading workflow-command">
          <div>
            <h2>Hiring slate</h2>
            <p>Filter by status, search titles, and jump into details or edits with one click.</p>
          </div>
          <div className="workflow-actions">
            <Link className="hero-primary" href="/dashboard/jobs/new">
              Create a job
            </Link>
            <Link className="hero-secondary" href="/dashboard">
              Overview
            </Link>
          </div>
        </div>

        <div className="workflow-summary-pills" aria-label="Jobs summary">
          <span className="summary-pill">
            <strong>{filteredJobs.length}</strong>
            <span>showing</span>
          </span>
          <span className="summary-pill">
            <strong>{publishedCount}</strong>
            <span>published</span>
          </span>
          <span className="summary-pill">
            <strong>{draftCount}</strong>
            <span>drafts</span>
          </span>
          <span className="summary-pill">
            <strong>{locationCount}</strong>
            <span>locations</span>
          </span>
          <span className="summary-pill">
            <strong>{freshUpdates}</strong>
            <span>fresh updates</span>
          </span>
        </div>

        <DashboardFilterBar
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
        />

        {isLoading ? (
          <div className="jobs-empty-state">
            <h3>Loading jobs</h3>
            <p>We&apos;re opening the recruiter jobs workspace now.</p>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="jobs-empty-state">
            <h3>No jobs match this view</h3>
            <p>Try clearing your filters, or create a new job to seed the recruiting slate.</p>
            <Link className="hero-primary" href="/dashboard/jobs/new">
              Create a job
            </Link>
          </div>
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
                            <button
                              className="table-action-button"
                              disabled={busyJobId === job.id || isPublishBlocked}
                              onClick={() => handleStatusToggle(job.id, nextStatus)}
                              type="button"
                            >
                              {busyJobId === job.id ? "Updating..." : nextActionLabel}
                            </button>
                          ) : null}
                          <Link className="table-action-button" href={`/dashboard/jobs/${job.id}/edit`}>
                            Edit
                          </Link>
                          <Link className="table-action-button is-primary" href={`/dashboard/jobs/${job.id}`}>
                            View
                          </Link>
                        </div>
                        {statusErrorByJobId[job.id] ? (
                          <div className="table-row-error">{statusErrorByJobId[job.id]}</div>
                        ) : isPublishBlocked ? (
                          <div className="table-row-note">
                            Missing: {publishReadiness.missingItems.map((item) => item.label).join(", ")}.
                          </div>
                        ) : null}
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
                <article className="job-card" key={job.id}>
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
                        <button
                          className="hero-secondary"
                          disabled={busyJobId === job.id || isPublishBlocked}
                          onClick={() => handleStatusToggle(job.id, nextStatus)}
                          type="button"
                        >
                          {busyJobId === job.id ? "Updating..." : nextActionLabel}
                        </button>
                      ) : null}
                      <Link className="hero-secondary" href={`/dashboard/jobs/${job.id}/edit`}>
                        Edit
                      </Link>
                      <Link className="hero-primary" href={`/dashboard/jobs/${job.id}`}>
                        View details
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

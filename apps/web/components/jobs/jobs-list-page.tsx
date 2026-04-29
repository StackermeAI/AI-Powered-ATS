"use client";

import Link from "next/link";
import { useState } from "react";
import { DashboardFilterBar } from "@/components/dashboard/dashboard-filter-bar";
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

export function JobsListPage() {
  const { jobs, isLoading, setJobStatus } = useJobs();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | JobStatus>("ALL");
  const [dateRange, setDateRange] = useState<DashboardDateRange>("ALL");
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
      <section className="hero-card">
        <div>
          <span className="section-badge">Jobs</span>
          <h2>Keep every role ready for recruiter action</h2>
          <p>
            Review the hiring slate, spot which openings are still drafts, and move from list to
            details or editing without leaving the protected dashboard shell.
          </p>
          <div className="hero-actions">
            <Link className="hero-primary" href="/dashboard/jobs/new">
              Create a job
            </Link>
            <Link className="hero-secondary" href="/dashboard">
              Back to overview
            </Link>
          </div>
        </div>
        <aside className="hero-aside">
          <strong>Recruiter checklist</strong>
          <ul>
            <li>Keep draft roles moving so sourcing does not stall.</li>
            <li>Refresh stale job descriptions before they age out.</li>
            <li>Use detail pages for publishing and final role review.</li>
          </ul>
        </aside>
      </section>

      <section className="section-grid">
        <article className="metric-card">
          <h3>Live roles</h3>
          <div className="metric-value">{publishedCount}</div>
          <div className="metric-trend">Published now</div>
          <p>Open roles recruiters can actively share and source against today.</p>
        </article>

        <article className="metric-card">
          <h3>Draft roles</h3>
          <div className="metric-value">{draftCount}</div>
          <div className="metric-trend">Need review</div>
          <p>Drafts usually need a final pass on scope, wording, or hiring manager alignment.</p>
        </article>

        <article className="metric-card">
          <h3>Coverage</h3>
          <div className="metric-value">{locationCount}</div>
          <div className="metric-trend">{freshUpdates} fresh updates</div>
          <p>Location spread and recent edits give recruiters a fast signal on role readiness.</p>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Hiring slate</h2>
            <p>Filter by status, search titles, and jump into details or edits with one click.</p>
          </div>
          <span className="section-badge">{filteredJobs.length} showing</span>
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

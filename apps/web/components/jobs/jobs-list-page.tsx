"use client";

import Link from "next/link";
import { useState } from "react";

import { formatEmploymentType, formatRelativeUpdate, type JobStatus } from "@/lib/jobs";
import { useJobs } from "@/hooks/useJobs";

import { JobStatusPill } from "./job-status-pill";

const statusFilterOptions: Array<"ALL" | JobStatus> = ["ALL", "DRAFT", "PUBLISHED", "CLOSED"];

export function JobsListPage() {
  const { jobs, isLoading, setJobStatus } = useJobs();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | JobStatus>("ALL");
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  const normalizedSearch = searchValue.trim().toLowerCase();

  const filteredJobs = jobs.filter((job) => {
    const matchesStatus = statusFilter === "ALL" ? true : job.status === statusFilter;
    const matchesSearch =
      !normalizedSearch ||
      job.title.toLowerCase().includes(normalizedSearch) ||
      job.department?.toLowerCase().includes(normalizedSearch) ||
      job.location?.toLowerCase().includes(normalizedSearch);

    return matchesStatus && matchesSearch;
  });

  const publishedCount = jobs.filter((job) => job.status === "PUBLISHED").length;
  const draftCount = jobs.filter((job) => job.status === "DRAFT").length;
  const locationCount = new Set(jobs.map((job) => job.location).filter(Boolean)).size;
  const freshUpdates = jobs.filter((job) => {
    const hoursSinceUpdate = (Date.now() - new Date(job.updatedAt).getTime()) / (1000 * 60 * 60);
    return hoursSinceUpdate <= 72;
  }).length;

  async function handleStatusToggle(jobId: string, nextStatus: JobStatus) {
    setBusyJobId(jobId);

    try {
      setJobStatus(jobId, nextStatus);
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

        <div className="jobs-toolbar">
          <label className="job-field">
            <span>Search roles</span>
            <input
              className="job-input"
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search by title, team, or location"
              value={searchValue}
            />
          </label>

          <label className="job-field jobs-filter-field">
            <span>Status</span>
            <select
              className="job-select"
              onChange={(event) => setStatusFilter(event.target.value as "ALL" | JobStatus)}
              value={statusFilter}
            >
              {statusFilterOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "ALL" ? "All statuses" : option.toLowerCase()}
                </option>
              ))}
            </select>
          </label>
        </div>

        {isLoading ? (
          <div className="jobs-empty-state">
            <h3>Loading jobs</h3>
            <p>We&apos;re opening the local recruiter jobs workspace now.</p>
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

                  <div className="job-card-footer">
                    <span className="line-item-meta">{formatRelativeUpdate(job.updatedAt)}</span>
                    <div className="job-actions">
                      {job.status !== "CLOSED" ? (
                        <button
                          className="hero-secondary"
                          disabled={busyJobId === job.id}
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

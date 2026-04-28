"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  formatEmploymentType,
  isPublishedJob,
  type Job,
} from "@/lib/jobs";
import { useJobs } from "@/hooks/useJobs";

function getDepartmentCount(jobs: Job[]) {
  return new Set(jobs.map((job) => job.department).filter(Boolean)).size;
}

function getLocationCount(jobs: Job[]) {
  return new Set(jobs.map((job) => job.location).filter(Boolean)).size;
}

export function PublicJobsListPage() {
  const { jobs, isLoading } = useJobs({ publicOnly: true });
  const [searchValue, setSearchValue] = useState("");
  const normalizedSearch = searchValue.trim().toLowerCase();

  const publishedJobs = useMemo(() => jobs.filter(isPublishedJob), [jobs]);

  const filteredJobs = useMemo(
    () =>
      publishedJobs.filter((job) => {
        if (!normalizedSearch) {
          return true;
        }

        return (
          job.title.toLowerCase().includes(normalizedSearch) ||
          job.department?.toLowerCase().includes(normalizedSearch) ||
          job.location?.toLowerCase().includes(normalizedSearch) ||
          job.description.toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, publishedJobs],
  );

  const departmentCount = getDepartmentCount(publishedJobs);
  const locationCount = getLocationCount(publishedJobs);

  return (
    <main className="public-jobs-page">
      <section className="public-jobs-hero">
        <div className="public-jobs-copy">
          <span className="public-eyebrow">Open roles</span>
          <h1>Find the published roles worth your next move</h1>
          <p>
            Browse the current openings, filter quickly across team and location, and open the full
            role brief before you decide to apply.
          </p>
        </div>

        <div className="public-jobs-stats">
          <div className="public-stat-card">
            <span>Published jobs</span>
            <strong>{publishedJobs.length}</strong>
          </div>
          <div className="public-stat-card">
            <span>Teams hiring</span>
            <strong>{departmentCount}</strong>
          </div>
          <div className="public-stat-card">
            <span>Locations</span>
            <strong>{locationCount}</strong>
          </div>
        </div>
      </section>

      <section className="public-jobs-board">
        <div className="public-section-header">
          <div>
            <h2>Published jobs only</h2>
            <p>Draft and closed roles stay out of the public view automatically.</p>
          </div>
          <span className="section-badge">{filteredJobs.length} showing</span>
        </div>

        <label className="candidate-search">
          <span>Search jobs</span>
          <input
            className="job-input"
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Search by title, team, location, or description"
            value={searchValue}
          />
        </label>

        {isLoading ? (
          <div className="jobs-empty-state">
            <h3>Loading published jobs</h3>
            <p>We&apos;re opening the current public jobs board now.</p>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="jobs-empty-state">
            <h3>No published jobs match this view</h3>
            <p>Try a broader search term or check back when more roles are live.</p>
          </div>
        ) : (
          <div className="public-job-list">
            {filteredJobs.map((job) => (
              <article className="public-job-card" key={job.id}>
                <div className="public-job-header">
                  <div>
                    <h3>{job.title}</h3>
                    <div className="job-card-meta">
                      <span>{job.department ?? "General team"}</span>
                      <span>{job.location ?? "Location flexible"}</span>
                      <span>{formatEmploymentType(job.employmentType)}</span>
                    </div>
                  </div>
                  <span className="job-status-pill status-published">Published</span>
                </div>

                <p className="job-card-description">{job.description}</p>

                <div className="public-job-actions">
                  <Link className="hero-primary" href={`/jobs/${job.id}`}>
                    View details
                  </Link>
                  <Link className="hero-secondary" href={`/jobs/${job.id}/apply`}>
                    Apply
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

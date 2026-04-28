"use client";

import Link from "next/link";
import { useMemo } from "react";

import {
  formatEmploymentType,
  formatJobDate,
  isPublishedJob,
} from "@/lib/jobs";
import { useJobs } from "@/hooks/useJobs";

type PublicJobDetailsPageProps = {
  jobId: string;
};

export function PublicJobDetailsPage({ jobId }: PublicJobDetailsPageProps) {
  const { jobs, isLoading } = useJobs({ publicOnly: true });
  const job = useMemo(
    () => jobs.find((entry) => entry.id === jobId && isPublishedJob(entry)) ?? null,
    [jobId, jobs],
  );

  if (isLoading && !job) {
    return (
      <main className="public-jobs-page">
        <section className="public-jobs-board jobs-empty-state">
          <h2>Loading job details</h2>
          <p>We&apos;re opening the published role brief now.</p>
        </section>
      </main>
    );
  }

  if (!job) {
    return (
      <main className="public-jobs-page">
        <section className="public-jobs-board jobs-empty-state">
          <h2>Job not available</h2>
          <p>This role is not currently published, or it may have been removed from the public board.</p>
          <Link className="hero-primary" href="/jobs">
            Back to jobs
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="public-jobs-page">
      <section className="public-job-detail-shell">
        <div className="public-job-detail-main">
          <span className="public-eyebrow">Published role</span>
          <h1>{job.title}</h1>
          <div className="job-card-meta">
            <span>{job.department ?? "General team"}</span>
            <span>{job.location ?? "Location flexible"}</span>
            <span>{formatEmploymentType(job.employmentType)}</span>
          </div>

          <div className="public-job-detail-body">
            <h2>Role overview</h2>
            <div className="job-description">{job.description}</div>
          </div>
        </div>

        <aside className="public-job-detail-aside">
          <div className="public-stat-card">
            <span>Status</span>
            <strong>Published</strong>
          </div>
          <div className="public-stat-card">
            <span>Posted</span>
            <strong>{formatJobDate(job.createdAt)}</strong>
          </div>
          <div className="public-job-actions public-job-actions-stacked">
            <Link className="hero-primary" href={`/jobs/${job.id}/apply`}>
              Apply now
            </Link>
            <Link className="hero-secondary" href="/jobs">
              Back to listings
            </Link>
          </div>
        </aside>
      </section>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";

import {
  formatEmploymentType,
  formatJobDate,
  formatRelativeUpdate,
  type JobStatus,
} from "@/lib/jobs";
import { useJobs } from "@/hooks/useJobs";

import { JobStatusPill } from "./job-status-pill";

type JobDetailsPageProps = {
  jobId: string;
};

export function JobDetailsPage({ jobId }: JobDetailsPageProps) {
  const { getJobById, isLoading, setJobStatus } = useJobs();
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const job = getJobById(jobId);

  async function updateStatus(nextStatus: JobStatus) {
    setIsUpdatingStatus(true);

    try {
      setJobStatus(jobId, nextStatus);
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  if (isLoading && !job) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Loading role details</h2>
          <p>We&apos;re pulling the latest job data from the local recruiter workspace.</p>
        </section>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Job not found</h2>
          <p>The role you&apos;re looking for is not in the current jobs workspace anymore.</p>
          <Link className="hero-primary" href="/dashboard/jobs">
            Back to jobs
          </Link>
        </section>
      </div>
    );
  }

  const publishAction =
    job.status === "PUBLISHED"
      ? {
          label: "Unpublish role",
          nextStatus: "DRAFT" as const,
          description: "Move the job back to draft if the brief needs one more pass.",
        }
      : {
          label: "Publish role",
          nextStatus: "PUBLISHED" as const,
          description: "Make the role recruiter-ready and visible as a live opening.",
        };

  return (
    <div className="dashboard-page">
      <section className="hero-card">
        <div>
          <div className="job-title-row">
            <h2>{job.title}</h2>
            <JobStatusPill status={job.status} />
          </div>
          <p>
            Review the full brief, keep the publish state current, and jump into editing when the
            role needs a sharper intake.
          </p>
          <div className="job-card-meta">
            <span>{job.department ?? "General team"}</span>
            <span>{job.location ?? "Location flexible"}</span>
            <span>{formatEmploymentType(job.employmentType)}</span>
          </div>
          <div className="hero-actions">
            <Link className="hero-primary" href={`/dashboard/jobs/${job.id}/edit`}>
              Edit role
            </Link>
            <Link className="hero-secondary" href={`/dashboard/applications?jobId=${job.id}`}>
              View applications
            </Link>
            <Link className="hero-secondary" href="/dashboard/jobs">
              Back to jobs
            </Link>
          </div>
        </div>
        <aside className="hero-aside">
          <strong>Role timeline</strong>
          <ul>
            <li>Created {formatJobDate(job.createdAt)}</li>
            <li>{formatRelativeUpdate(job.updatedAt)}</li>
            <li>Slug: /jobs/{job.slug}</li>
          </ul>
        </aside>
      </section>

      <section className="dashboard-grid job-detail-grid">
        <article className="section-card">
          <div className="section-heading">
            <div>
              <h2>Job brief</h2>
              <p>This is the description recruiters and hiring partners can align around.</p>
            </div>
            <span className="section-badge">Details</span>
          </div>
          <div className="job-description">{job.description}</div>
        </article>

        <article className="timeline-card">
          <h3>Publishing</h3>
          <p>{publishAction.description}</p>
          <button
            className="hero-primary"
            disabled={isUpdatingStatus || job.status === "CLOSED"}
            onClick={() => updateStatus(publishAction.nextStatus)}
            type="button"
          >
            {job.status === "CLOSED"
              ? "Closed roles stay archived"
              : isUpdatingStatus
                ? "Updating..."
                : publishAction.label}
          </button>
          <ul className="timeline-list">
            <li>
              <div>Status</div>
              <div className="line-item-meta">{job.status.toLowerCase()}</div>
            </li>
            <li>
              <div>Department</div>
              <div className="line-item-meta">{job.department ?? "General team"}</div>
            </li>
            <li>
              <div>Location</div>
              <div className="line-item-meta">{job.location ?? "Location flexible"}</div>
            </li>
          </ul>
        </article>
      </section>
    </div>
  );
}

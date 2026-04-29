"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getJobPublishReadiness, type CreateJobInput } from "@/lib/jobs";
import { useJobs } from "@/hooks/useJobs";
import { JobForm } from "./job-form";
import { JobStatusPill } from "./job-status-pill";

type EditJobPageProps = {
  jobId: string;
};

export function EditJobPage({ jobId }: EditJobPageProps) {
  const router = useRouter();
  const { checkJobSlugAvailability, getJobById, isLoading, setJobStatus, updateJob } = useJobs();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const job = getJobById(jobId);

  async function handleUpdateJob(input: CreateJobInput) {
    setIsSubmitting(true);

    try {
      const updatedJob = await updateJob(jobId, input);
      router.push(`/dashboard/jobs/${updatedJob.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusUpdate() {
    if (!job || job.status === "CLOSED") {
      return;
    }

    setStatusError(null);
    setIsUpdatingStatus(true);

    try {
      await setJobStatus(job.id, job.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED");
    } catch (error) {
      setStatusError(
        error instanceof Error ? error.message : "We could not update this job status right now.",
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  if (isLoading && !job) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Loading job</h2>
          <p>We&apos;re opening the current role details so you can edit the brief.</p>
        </section>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Job not found</h2>
          <p>This role is no longer available in the recruiter jobs workspace.</p>
          <Link className="hero-primary" href="/dashboard/jobs">
            Back to jobs
          </Link>
        </section>
      </div>
    );
  }

  const publishReadiness = getJobPublishReadiness(job);
  const isPublishBlocked = job.status === "DRAFT" && !publishReadiness.isReady;

  return (
    <div className="dashboard-page">
      <JobForm
        cancelHref={`/dashboard/jobs/${job.id}`}
        helperText="Update the intake details here, then head back to the detail view when you want to publish or share the role."
        initialJob={job}
        isSubmitting={isSubmitting}
        mode="edit"
        onCheckSlugAvailability={checkJobSlugAvailability}
        onSubmit={handleUpdateJob}
        submitLabel="Save changes"
      />

      <section className="dashboard-grid job-secondary-grid">
        <article className="section-card">
          <div className="section-heading">
            <div>
              <h2>Role state</h2>
              <p>Publishing stays separate so recruiters can finish edits before pushing live.</p>
            </div>
            <JobStatusPill status={job.status} />
          </div>
          <button
            className="hero-secondary"
            disabled={isUpdatingStatus || job.status === "CLOSED" || isPublishBlocked}
            onClick={handleStatusUpdate}
            type="button"
          >
            {job.status === "CLOSED"
              ? "Closed roles stay archived"
              : isUpdatingStatus
                ? "Updating..."
                : job.status === "PUBLISHED"
                  ? "Move back to draft"
                  : "Publish after review"}
          </button>
          {statusError ? <div className="job-form-error">{statusError}</div> : null}
          {isPublishBlocked ? (
            <div className="candidate-empty-note">
              Finish before publishing:{" "}
              {publishReadiness.missingItems.map((item) => item.label).join(", ")}.
            </div>
          ) : null}
        </article>

        <article className="timeline-card">
          <h3>Editing note</h3>
          <p>
            Saved changes return you to the detail page so the publish state and final brief are
            visible together.
          </p>
          <ul className="timeline-list">
            <li>
              <div>Current title</div>
              <div className="line-item-meta">{job.title}</div>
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

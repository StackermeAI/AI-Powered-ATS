"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApplications } from "@/hooks/useApplications";
import { useJobs } from "@/hooks/useJobs";
import {
  DEFAULT_APPLICATION_PIPELINE,
  formatApplicationRelativeUpdate,
  formatApplicationScore,
  formatRecruiterRating,
} from "@/lib/applications";
import {
  formatEmploymentType,
  formatJobDate,
  formatRelativeUpdate,
  getJobPublishReadiness,
  type JobStatus,
} from "@/lib/jobs";
import { ApplicationStatusPill } from "../applications/application-status-pill";
import { JobStatusPill } from "./job-status-pill";

type JobDetailsPageProps = {
  jobId: string;
};

export function JobDetailsPage({ jobId }: JobDetailsPageProps) {
  const { getJobById, isLoading, setJobStatus } = useJobs();
  const {
    applications,
    error: applicationsError,
    isLoading: areApplicationsLoading,
  } = useApplications();
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const job = getJobById(jobId);

  const jobApplications = useMemo(
    () =>
      applications
        .filter((application) => application.job.id === jobId)
        .sort(
          (left, right) =>
            new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
        ),
    [applications, jobId],
  );

  const candidateCount = useMemo(
    () => new Set(jobApplications.map((application) => application.candidate.id)).size,
    [jobApplications],
  );

  const pipelineSummary = useMemo(
    () =>
      DEFAULT_APPLICATION_PIPELINE.map((stage) => ({
        ...stage,
        count: jobApplications.filter((application) => application.status === stage.key).length,
      })),
    [jobApplications],
  );

  const activeApplicationCount = useMemo(
    () =>
      jobApplications.filter(
        (application) =>
          application.status !== "HIRED" && application.status !== "REJECTED",
      ).length,
    [jobApplications],
  );

  async function updateStatus(nextStatus: JobStatus) {
    setStatusError(null);
    setIsUpdatingStatus(true);

    try {
      await setJobStatus(jobId, nextStatus);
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
          <h2>Loading role details</h2>
          <p>We&apos;re pulling the latest job data from the recruiter API.</p>
        </section>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Job not found</h2>
          <p>The role you&apos;re looking for is not in the current recruiter workspace anymore.</p>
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
  const publishReadiness = getJobPublishReadiness(job);
  const isPublishBlocked = publishAction.nextStatus === "PUBLISHED" && !publishReadiness.isReady;

  return (
    <div className="dashboard-page">
      <section className="hero-card">
        <div>
          <div className="job-title-row">
            <h2>{job.title}</h2>
            <JobStatusPill status={job.status} />
          </div>
          <p>
            Review the full brief, keep the publish state current, and track pipeline momentum for
            this role from one recruiter view.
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

      <section className="section-grid">
        <article className="metric-card">
          <h3>Candidate count</h3>
          <div className="metric-value">{candidateCount}</div>
          <div className="metric-trend">Linked profiles</div>
          <p>Distinct candidate volume shows how much real pipeline this role has attracted.</p>
        </article>

        <article className="metric-card">
          <h3>Applications</h3>
          <div className="metric-value">{jobApplications.length}</div>
          <div className="metric-trend">{activeApplicationCount} active</div>
          <p>Application volume keeps the recruiter read on pipeline depth close to the job brief.</p>
        </article>

        <article className="metric-card">
          <h3>Pipeline stages</h3>
          <div className="metric-value">
            {pipelineSummary.filter((stage) => stage.count > 0).length}
          </div>
          <div className="metric-trend">Visible movement</div>
          <p>Stage spread helps recruiters spot whether this role is moving or getting stuck.</p>
        </article>
      </section>

      <section className="dashboard-grid job-detail-grid">
        <article className="section-card">
          <div className="section-heading">
            <div>
              <h2>Job overview</h2>
              <p>Core role context and recruiter-facing metadata for this opening.</p>
            </div>
            <span className="section-badge">Overview</span>
          </div>

          <div className="job-overview-grid">
            <div className="candidate-profile-card">
              <span>Status</span>
              <strong>{job.status}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Department</span>
              <strong>{job.department ?? "General team"}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Location</span>
              <strong>{job.location ?? "Location flexible"}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Employment type</span>
              <strong>{formatEmploymentType(job.employmentType)}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Experience level</span>
              <strong>{job.experienceLevel ?? "Not specified"}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Candidate count</span>
              <strong>{candidateCount}</strong>
            </div>
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Role overview</span>
              <strong>{job.description}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Required skills</span>
              <strong>
                {job.requiredSkills.length > 0 ? job.requiredSkills.join(", ") : "Not specified"}
              </strong>
            </div>
            <div className="candidate-profile-card">
              <span>Preferred skills</span>
              <strong>
                {job.preferredSkills.length > 0 ? job.preferredSkills.join(", ") : "Not specified"}
              </strong>
            </div>
          </div>
        </article>

        <article className="timeline-card">
          <h3>Publishing</h3>
          <p>{publishAction.description}</p>
          <button
            className="hero-primary"
            disabled={isUpdatingStatus || job.status === "CLOSED" || isPublishBlocked}
            onClick={() => updateStatus(publishAction.nextStatus)}
            type="button"
          >
            {job.status === "CLOSED"
              ? "Closed roles stay archived"
              : isUpdatingStatus
                ? "Updating..."
                : publishAction.label}
          </button>
          {statusError ? <div className="job-form-error">{statusError}</div> : null}
          {isPublishBlocked ? (
            <div className="candidate-empty-note">
              Finish before publishing:{" "}
              {publishReadiness.missingItems.map((item) => item.label).join(", ")}.
            </div>
          ) : null}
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
            <li>
              <div>Applications</div>
              <div className="line-item-meta">{jobApplications.length} linked to this role</div>
            </li>
          </ul>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Application pipeline summary</h2>
            <p>See how this role&apos;s candidates are distributed across the hiring pipeline.</p>
          </div>
          <span className="section-badge">Pipeline</span>
        </div>

        {applicationsError && jobApplications.length === 0 ? (
          <div className="candidate-empty-note">{applicationsError}</div>
        ) : areApplicationsLoading && jobApplications.length === 0 ? (
          <div className="candidate-empty-note">Loading job pipeline summary.</div>
        ) : (
          <>
            <div className="job-pipeline-summary-grid">
              {pipelineSummary.map((stage) => (
                <article className="job-pipeline-summary-card" key={stage.key}>
                  <div className="section-badge">{stage.label}</div>
                  <strong>{stage.count}</strong>
                  <span>{stage.terminal ? "Outcome stage" : "Open pipeline stage"}</span>
                </article>
              ))}
            </div>

            {jobApplications.length === 0 ? (
              <div className="candidate-empty-note">
                No applications are currently linked to this role.
              </div>
            ) : (
              <div className="job-linked-candidate-list">
                {jobApplications.slice(0, 4).map((application) => (
                  <article className="job-linked-candidate-card" key={application.id}>
                    <div className="candidate-history-top">
                      <div>
                        <h3>{application.candidate.fullName}</h3>
                        <div className="candidate-history-meta">
                          <span>{application.candidate.email}</span>
                          <span>{application.source ?? "Source pending"}</span>
                        </div>
                      </div>
                      <ApplicationStatusPill status={application.status} />
                    </div>

                    <div className="application-score-grid candidate-history-score-grid">
                      <div className="application-score-card">
                        <span>Recruiter</span>
                        <strong>{formatRecruiterRating(application.recruiterRating)}</strong>
                      </div>
                      <div className="application-score-card">
                        <span>AI score</span>
                        <strong>{formatApplicationScore(application.score)}</strong>
                      </div>
                      <div className="application-score-card">
                        <span>Hybrid</span>
                        <strong>{formatApplicationScore(application.hybridScore)}</strong>
                      </div>
                      <div className="application-score-card">
                        <span>Updated</span>
                        <strong>{formatApplicationRelativeUpdate(application.updatedAt)}</strong>
                      </div>
                    </div>

                    <p className="candidate-headline">
                      {application.recruiterEvaluationNotes ??
                        application.recruiterSummary ??
                        application.recommendationSummary ??
                        application.candidate.headline ??
                        "No recruiter summary is stored for this application yet."}
                    </p>

                    <div className="candidate-history-footer">
                      <span className="line-item-meta">
                        Applied {formatJobDate(application.appliedAt)}
                      </span>
                      <Link
                        className="hero-primary"
                        href={`/dashboard/applications/${application.id}`}
                      >
                        View application
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

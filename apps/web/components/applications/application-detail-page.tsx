"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  DEFAULT_APPLICATION_PIPELINE,
  formatApplicationDate,
  formatApplicationRelativeUpdate,
  isTerminalApplicationStatus,
  type ApplicationStage,
} from "@/lib/applications";
import { useApplications } from "@/hooks/useApplications";

import { ApplicationStatusPill } from "./application-status-pill";

type ApplicationDetailPageProps = {
  applicationId: string;
};

export function ApplicationDetailPage({ applicationId }: ApplicationDetailPageProps) {
  const { getApplicationById, isLoading, updateApplicationStatus } = useApplications();
  const [isUpdating, setIsUpdating] = useState(false);
  const application = getApplicationById(applicationId);
  const [selectedStage, setSelectedStage] = useState<ApplicationStage>(
    application?.status ?? "APPLIED",
  );

  useEffect(() => {
    if (!application) {
      return;
    }

    setSelectedStage(application.status);
  }, [application]);

  async function handleStageUpdate() {
    if (!application) {
      return;
    }

    setIsUpdating(true);

    try {
      updateApplicationStatus(application.id, selectedStage);
    } finally {
      setIsUpdating(false);
    }
  }

  if (isLoading && !application) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Loading application</h2>
          <p>We&apos;re pulling the latest application details from the recruiter workspace.</p>
        </section>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Application not found</h2>
          <p>The application you&apos;re looking for is not in the current workspace anymore.</p>
          <Link className="hero-primary" href="/dashboard/applications">
            Back to applications
          </Link>
        </section>
      </div>
    );
  }

  const isTerminal = isTerminalApplicationStatus(application.status);
  const resumes = application.candidate.resumes ?? [];

  return (
    <div className="dashboard-page">
      <section className="hero-card">
        <div>
          <span className="section-badge">Application detail</span>
          <h2>
            {application.candidate.fullName} to {application.job.title}
          </h2>
          <p>
            Keep the full application story visible here, then update the stage when the recruiter
            conversation moves forward.
          </p>
          <div className="hero-actions">
            <Link className="hero-primary" href={`/dashboard/candidates/${application.candidate.id}`}>
              Open candidate
            </Link>
            <Link className="hero-secondary" href={`/dashboard/applications?jobId=${application.job.id}`}>
              View job applications
            </Link>
          </div>
        </div>
        <aside className="hero-aside">
          <strong>Application snapshot</strong>
          <ul>
            <li>Applied {formatApplicationDate(application.appliedAt)}</li>
            <li>{formatApplicationRelativeUpdate(application.updatedAt)}</li>
            <li>{application.source ?? "Source pending"}</li>
          </ul>
        </aside>
      </section>

      <section className="dashboard-grid application-detail-grid">
        <article className="section-card">
          <div className="section-heading">
            <div>
              <h2>Profile + role</h2>
              <p>Candidate and job context stay together so recruiter decisions stay grounded.</p>
            </div>
            <ApplicationStatusPill status={application.status} />
          </div>

          <div className="application-profile-grid">
            <div className="candidate-profile-card">
              <span>Candidate</span>
              <strong>{application.candidate.fullName}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Job</span>
              <strong>{application.job.title}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Email</span>
              <strong>{application.candidate.email}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Score</span>
              <strong>
                {application.score !== null ? application.score : "Awaiting recruiter score"}
              </strong>
            </div>
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Candidate headline</span>
              <strong>
                {application.candidate.headline ??
                  "Recruiter summary has not been added for this candidate yet."}
              </strong>
            </div>
          </div>
        </article>

        <article className="timeline-card">
          <h3>Stage control</h3>
          <p>
            Update the application stage here. Terminal states stay locked once the outcome is
            final.
          </p>
          <select
            className="job-select application-detail-select"
            disabled={isTerminal || isUpdating}
            onChange={(event) => setSelectedStage(event.target.value as ApplicationStage)}
            value={selectedStage}
          >
            {DEFAULT_APPLICATION_PIPELINE.map((stage) => (
              <option key={stage.key} value={stage.key}>
                {stage.label}
              </option>
            ))}
          </select>
          <button
            className="hero-primary"
            disabled={isTerminal || isUpdating || selectedStage === application.status}
            onClick={handleStageUpdate}
            type="button"
          >
            {isTerminal
              ? "Terminal state locked"
              : isUpdating
                ? "Updating..."
                : "Save stage"}
          </button>
          <ul className="timeline-list">
            {DEFAULT_APPLICATION_PIPELINE.map((stage) => (
              <li key={stage.key}>
                <div>{stage.label}</div>
                <div className="line-item-meta">
                  {stage.key === application.status
                    ? "Current stage"
                    : stage.terminal
                      ? "Terminal stage"
                      : "Available"}
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Resume access</h2>
            <p>Review the candidate&apos;s attached resumes directly from the application workflow.</p>
          </div>
          <span className="section-badge">Files</span>
        </div>
        {resumes.length === 0 ? (
          <div className="candidate-empty-note">No resume is attached to this candidate yet.</div>
        ) : (
          <ul className="timeline-list">
            {resumes.map((resume) => (
              <li key={resume.id}>
                <div className="candidate-resume-row">
                  <div>
                    <div>{resume.fileName}</div>
                    <div className="line-item-meta">
                      Added {formatApplicationDate(resume.createdAt)}
                      {resume.applicationId === application.id ? " • Attached to this application" : ""}
                    </div>
                  </div>
                  <div className="candidate-resume-actions">
                    {resume.canPreview && resume.previewUrl ? (
                      <a
                        className="hero-secondary candidate-inline-link"
                        href={resume.previewUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        Preview
                      </a>
                    ) : null}
                    <a className="hero-secondary candidate-inline-link" href={resume.fileUrl}>
                      Download
                    </a>
                  </div>
                </div>
                {resume.extractedText ? (
                  <div className="candidate-resume-excerpt">{resume.extractedText}</div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

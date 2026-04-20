"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  canTransitionApplicationStage,
  DEFAULT_APPLICATION_PIPELINE,
  formatApplicationScore,
  formatApplicationDate,
  formatApplicationRelativeUpdate,
  formatScoreRecommendation,
  formatApplicationStatus,
  formatRecruiterRating,
  getAllowedApplicationStageTransitions,
  isTerminalApplicationStatus,
  type ApplicationStage,
} from "@/lib/applications";
import { ActivityLogPanel } from "@/components/activity/activity-log-panel";
import { ApplicationStatusHistory } from "@/components/applications/application-status-history";
import { useApplications } from "@/hooks/useApplications";
import { NotesPanel } from "@/components/notes/notes-panel";

import { ApplicationStatusPill } from "./application-status-pill";

type ApplicationDetailPageProps = {
  applicationId: string;
};

export function ApplicationDetailPage({ applicationId }: ApplicationDetailPageProps) {
  const {
    error,
    getApplicationById,
    isLoading,
    updateApplicationReview,
    updateApplicationStatus,
  } = useApplications();
  const [isUpdating, setIsUpdating] = useState(false);
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const application = getApplicationById(applicationId);
  const [selectedStage, setSelectedStage] = useState<ApplicationStage>(
    application?.status ?? "APPLIED",
  );
  const [selectedRecruiterRating, setSelectedRecruiterRating] = useState(
    application?.recruiterRating === null || application?.recruiterRating === undefined
      ? ""
      : String(application.recruiterRating),
  );
  const [recruiterEvaluationNotes, setRecruiterEvaluationNotes] = useState(
    application?.recruiterEvaluationNotes ?? "",
  );

  useEffect(() => {
    if (!application) {
      return;
    }

    setSelectedStage(application.status);
    setSelectedRecruiterRating(
      application.recruiterRating === null ? "" : String(application.recruiterRating),
    );
    setRecruiterEvaluationNotes(application.recruiterEvaluationNotes ?? "");
  }, [application]);

  async function handleStageUpdate() {
    if (!application) {
      return;
    }

    if (!canTransitionApplicationStage(application.status, selectedStage)) {
      return;
    }

    setIsUpdating(true);

    try {
      await updateApplicationStatus(application.id, selectedStage);
      setActivityRefreshKey((current) => current + 1);
    } catch {
      // The hook exposes the backend validation error for rendering.
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleReviewUpdate() {
    if (!application) {
      return;
    }

    setIsSavingReview(true);

    try {
      await updateApplicationReview(application.id, {
        recruiterRating:
          selectedRecruiterRating.trim().length === 0 ? null : Number(selectedRecruiterRating),
        recruiterEvaluationNotes,
      });
      setActivityRefreshKey((current) => current + 1);
    } catch {
      // The hook exposes the backend validation error for rendering.
    } finally {
      setIsSavingReview(false);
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
  const allowedStageTransitions = getAllowedApplicationStageTransitions(application.status);
  const canCommitStageChange =
    selectedStage !== application.status
    && canTransitionApplicationStage(application.status, selectedStage);
  const canCommitReviewChange =
    selectedRecruiterRating !==
      (application.recruiterRating === null ? "" : String(application.recruiterRating))
    || recruiterEvaluationNotes !== (application.recruiterEvaluationNotes ?? "");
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
              <span>Recommendation</span>
              <strong>{formatScoreRecommendation(application.scoreRecommendation)}</strong>
            </div>
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Candidate headline</span>
              <strong>
                {application.candidate.headline ??
                  "Recruiter summary has not been added for this candidate yet."}
              </strong>
            </div>
          </div>

          <div className="application-score-grid application-score-grid-detail">
            <div className="application-score-card">
              <span>Recruiter score</span>
              <strong>{formatRecruiterRating(application.recruiterRating)}</strong>
            </div>
            <div className="application-score-card">
              <span>AI score</span>
              <strong>{formatApplicationScore(application.score)}</strong>
            </div>
            <div className="application-score-card">
              <span>Semantic score</span>
              <strong>{formatApplicationScore(application.semanticScore)}</strong>
            </div>
            <div className="application-score-card">
              <span>Hybrid score</span>
              <strong>{formatApplicationScore(application.hybridScore)}</strong>
            </div>
          </div>
        </article>

        <article className="timeline-card">
          <h3>Stage control</h3>
          <p>
            Update the application stage here. Terminal states stay locked once the outcome is
            final.
          </p>
          {error ? <div className="job-form-error">{error}</div> : null}
          <div className="line-item-meta">
            {allowedStageTransitions.length > 0
              ? `Allowed next stages: ${allowedStageTransitions.map(formatApplicationStatus).join(", ")}`
              : "Allowed next stages: Locked"}
          </div>
          <select
            className="job-select application-detail-select"
            disabled={isTerminal || isUpdating}
            onChange={(event) => setSelectedStage(event.target.value as ApplicationStage)}
            value={selectedStage}
          >
            {DEFAULT_APPLICATION_PIPELINE.map((stage) => (
              <option
                disabled={
                  stage.key !== application.status
                  && !allowedStageTransitions.includes(stage.key)
                }
                key={stage.key}
                value={stage.key}
              >
                {stage.label}
              </option>
            ))}
          </select>
          <button
            className="hero-primary"
            disabled={isTerminal || isUpdating || !canCommitStageChange}
            onClick={() => void handleStageUpdate()}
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
                    : allowedStageTransitions.includes(stage.key)
                      ? "Allowed next stage"
                    : stage.terminal
                      ? "Terminal stage"
                      : "Unavailable from here"}
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>AI assessment</h2>
            <p>Give recruiters a concise read on why this candidate is rising or slipping.</p>
          </div>
          <span className="section-badge">AI review</span>
        </div>

        <div className="application-ai-summary">
          <div className="application-ai-summary-card">
            <span>Recruiter summary</span>
            <strong>
              {application.recruiterSummary ??
                "A recruiter-friendly summary will appear here after AI summary generation runs."}
            </strong>
          </div>

          <div className="application-ai-summary-card">
            <span>Concise explanation</span>
            <strong>
              {application.recommendationSummary ??
                "A concise explanation will appear here after scoring is complete."}
            </strong>
          </div>
        </div>

        <div className="application-insight-grid application-insight-grid-detail">
          <div className="application-insight-card">
            <span>Strengths</span>
            <ul className="application-insight-list">
              {(application.strengths.length > 0
                ? application.strengths
                : ["AI strengths will appear here once a score has been generated."]
              ).map((strength) => (
                <li key={strength}>{strength}</li>
              ))}
            </ul>
          </div>

          <div className="application-insight-card">
            <span>Gaps</span>
            <ul className="application-insight-list">
              {(application.gaps.length > 0
                ? application.gaps
                : ["No major recruiter-facing gaps are stored for this application yet."]
              ).map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="application-insight-grid application-insight-grid-detail">
          <div className="application-insight-card">
            <span>Matched skills</span>
            <ul className="application-insight-list">
              {(application.matchedSkills.length > 0
                ? application.matchedSkills
                : ["Matched skills will appear once parsed resume and job data are compared."]
              ).map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </div>

          <div className="application-insight-card">
            <span>Missing skills</span>
            <ul className="application-insight-list">
              {(application.missingSkills.length > 0
                ? application.missingSkills
                : ["No missing skills are recorded for this application yet."]
              ).map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Recruiter evaluation</h2>
            <p>Store the manual recruiter score and role-specific evaluation notes here.</p>
          </div>
          <span className="section-badge">Manual review</span>
        </div>

        <div className="application-ai-summary">
          <div className="application-ai-summary-card">
            <span>Current recruiter score</span>
            <strong>{formatRecruiterRating(application.recruiterRating)}</strong>
          </div>

          <div className="application-ai-summary-card">
            <span>Saved evaluation notes</span>
            <strong>
              {application.recruiterEvaluationNotes ??
                "No recruiter evaluation notes have been saved for this application yet."}
            </strong>
          </div>
        </div>

        <div className="application-review-form">
          <label className="job-field">
            <span>Manual recruiter score</span>
            <select
              className="job-select"
              disabled={isSavingReview}
              onChange={(event) => setSelectedRecruiterRating(event.target.value)}
              value={selectedRecruiterRating}
            >
              <option value="">No score yet</option>
              <option value="1">1 / 5</option>
              <option value="2">2 / 5</option>
              <option value="3">3 / 5</option>
              <option value="4">4 / 5</option>
              <option value="5">5 / 5</option>
            </select>
          </label>

          <label className="job-field job-field-full">
            <span>Recruiter evaluation notes</span>
            <textarea
              className="job-textarea application-review-textarea"
              disabled={isSavingReview}
              onChange={(event) => setRecruiterEvaluationNotes(event.target.value)}
              placeholder="Add recruiter-specific takeaways, follow-up risks, and interview guidance."
              value={recruiterEvaluationNotes}
            />
          </label>

          <div className="application-review-actions">
            <span className="line-item-meta">
              Save a manual rating even when the AI score is still pending.
            </span>
            <button
              className="hero-primary"
              disabled={isSavingReview || !canCommitReviewChange}
              onClick={() => void handleReviewUpdate()}
              type="button"
            >
              {isSavingReview ? "Saving review..." : "Save recruiter review"}
            </button>
          </div>
        </div>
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

      <ApplicationStatusHistory application={application} refreshKey={activityRefreshKey} />

      <ActivityLogPanel
        applicationId={application.id}
        candidateId={application.candidate.id}
        description="Keep recruiter-visible actions, stage movements, and note activity easy to scan from one timeline."
        refreshKey={activityRefreshKey}
        title="Application activity"
      />

      <NotesPanel
        applicationId={application.id}
        candidateId={application.candidate.id}
        description="Add team comments, interview context, replies, and internal-only discussion threads for this application."
        onNoteCreated={() => setActivityRefreshKey((current) => current + 1)}
        title="Application comments"
      />
    </div>
  );
}

"use client";

import Link from "next/link";

import {
  formatCandidateDate,
  formatCandidateRelativeUpdate,
} from "@/lib/candidates";
import { useCandidates } from "@/hooks/useCandidates";

type CandidateDetailPageProps = {
  candidateId: string;
};

function formatResumeSize(fileSizeBytes: number) {
  if (fileSizeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(fileSizeBytes / 1024))} KB`;
  }

  return `${(fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CandidateDetailPage({ candidateId }: CandidateDetailPageProps) {
  const { getCandidateById, isLoading } = useCandidates();
  const candidate = getCandidateById(candidateId);

  if (isLoading && !candidate) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Loading candidate profile</h2>
          <p>We&apos;re pulling the latest profile details from the local recruiter workspace.</p>
        </section>
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="dashboard-page">
        <section className="section-card jobs-empty-state">
          <h2>Candidate not found</h2>
          <p>The profile you&apos;re looking for is not in the current candidate workspace anymore.</p>
          <Link className="hero-primary" href="/dashboard/candidates">
            Back to candidates
          </Link>
        </section>
      </div>
    );
  }

  const resumes = candidate.resumes ?? [];
  const currentResume = candidate.currentResume ?? resumes.find((resume) => resume.isCurrent) ?? null;

  return (
    <div className="dashboard-page">
      <section className="hero-card">
        <div>
          <span className="section-badge">Candidate profile</span>
          <h2>{candidate.fullName}</h2>
          <p>
            {candidate.headline ??
              "This profile has core contact details, but still needs a recruiter-facing summary."}
          </p>
          <div className="hero-actions">
            <a className="hero-primary" href={`mailto:${candidate.email}`}>
              Email candidate
            </a>
            <Link className="hero-secondary" href="/dashboard/candidates">
              Back to candidates
            </Link>
          </div>
        </div>
        <aside className="hero-aside">
          <strong>Profile snapshot</strong>
          <ul>
            <li>Added {formatCandidateDate(candidate.createdAt)}</li>
            <li>{formatCandidateRelativeUpdate(candidate.updatedAt)}</li>
            <li>{resumes.length ? `${resumes.length} resume attached` : "No resume attached yet"}</li>
            <li>{currentResume ? `Current resume: v${currentResume.version}` : "Current resume pending"}</li>
          </ul>
        </aside>
      </section>

      <section className="dashboard-grid candidate-detail-grid">
        <article className="section-card">
          <div className="section-heading">
            <div>
              <h2>Profile details</h2>
              <p>Basic recruiter-facing contact and summary information for this candidate.</p>
            </div>
            <span className="section-badge">Profile</span>
          </div>

          <div className="candidate-profile-grid">
            <div className="candidate-profile-card">
              <span>Email</span>
              <strong>{candidate.email}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Phone</span>
              <strong>{candidate.phone ?? "Not provided yet"}</strong>
            </div>
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Headline</span>
              <strong>
                {candidate.headline ?? "Waiting on recruiter summary or imported profile headline."}
              </strong>
            </div>
          </div>
        </article>

        <article className="timeline-card">
          <h3>Resume library</h3>
          <p>Attached resumes and extracted snippets stay visible from the candidate profile.</p>
          {resumes.length === 0 ? (
            <div className="candidate-empty-note">
              Resume upload is still pending for this profile.
            </div>
          ) : (
            <ul className="timeline-list">
              {resumes.map((resume) => (
                <li key={resume.id}>
                  <div className="candidate-resume-row">
                    <div>
                      <div>{resume.fileName}</div>
                      <div className="line-item-meta">
                        {resume.isCurrent ? "Current" : `Version ${resume.version}`} | Added{" "}
                        {formatCandidateDate(resume.createdAt)} | {formatResumeSize(resume.fileSizeBytes)}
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
        </article>
      </section>
    </div>
  );
}

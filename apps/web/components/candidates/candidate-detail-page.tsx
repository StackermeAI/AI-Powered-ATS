"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { ActivityLogPanel } from "@/components/activity/activity-log-panel";
import { ApplicationStatusPill } from "@/components/applications/application-status-pill";
import { NotesPanel } from "@/components/notes/notes-panel";
import { useApplications } from "@/hooks/useApplications";
import { useCandidates } from "@/hooks/useCandidates";
import {
  formatApplicationDate,
  formatApplicationRelativeUpdate,
  formatApplicationScore,
  formatRecruiterRating,
  formatScoreRecommendation,
  type ApplicationDetail,
} from "@/lib/applications";
import {
  formatCandidateDate,
  formatCandidateRelativeUpdate,
  type Resume,
} from "@/lib/candidates";

type CandidateDetailPageProps = {
  candidateId: string;
};

function formatResumeSize(fileSizeBytes: number) {
  if (fileSizeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(fileSizeBytes / 1024))} KB`;
  }

  return `${(fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uniqueItems(values: string[], limit?: number) {
  const normalized = values.filter(Boolean);
  const unique = [...new Set(normalized)];

  return typeof limit === "number" ? unique.slice(0, limit) : unique;
}

function buildCandidateAiSummary(applications: ApplicationDetail[]) {
  const sortedApplications = [...applications].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
  const primaryApplication =
    sortedApplications.find(
      (application) => application.recruiterSummary || application.recommendationSummary,
    ) ?? sortedApplications[0] ?? null;

  return {
    primaryApplication,
    strengths: uniqueItems(sortedApplications.flatMap((application) => application.strengths), 4),
    gaps: uniqueItems(sortedApplications.flatMap((application) => application.gaps), 4),
    matchedSkills: uniqueItems(
      sortedApplications.flatMap((application) => application.matchedSkills),
      6,
    ),
    missingSkills: uniqueItems(
      sortedApplications.flatMap((application) => application.missingSkills),
      6,
    ),
  };
}

function ResumeLibraryItem({ resume }: { resume: Resume }) {
  const parsedData = resume.parsedData;

  return (
    <article className="candidate-resume-library-item">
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

      {resume.extractedText ? <div className="candidate-resume-excerpt">{resume.extractedText}</div> : null}

      {parsedData ? (
        <div className="candidate-resume-structured">
          {parsedData.summary ? (
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Parsed summary</span>
              <strong>{parsedData.summary}</strong>
            </div>
          ) : null}

          {parsedData.skills.length > 0 ? (
            <div className="application-insight-card">
              <span>Skills</span>
              <ul className="application-insight-list">
                {parsedData.skills.slice(0, 8).map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {parsedData.experience.length > 0 ? (
            <div className="application-insight-card">
              <span>Experience</span>
              <ul className="application-insight-list">
                {parsedData.experience.slice(0, 3).map((experience) => (
                  <li key={`${experience.company}-${experience.title}`}>
                    {experience.title} at {experience.company}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function CandidateDetailPage({ candidateId }: CandidateDetailPageProps) {
  const { getCandidateById, isLoading } = useCandidates();
  const {
    applications,
    error: applicationsError,
    isLoading: areApplicationsLoading,
  } = useApplications();
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const candidate = getCandidateById(candidateId);

  const candidateApplications = useMemo(
    () =>
      applications
        .filter((application) => application.candidate.id === candidateId)
        .sort(
          (left, right) =>
            new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
        ),
    [applications, candidateId],
  );

  const aiSummary = useMemo(
    () => buildCandidateAiSummary(candidateApplications),
    [candidateApplications],
  );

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
  const parsedResume = currentResume?.parsedData ?? null;
  const averageHybridScore =
    candidateApplications.length > 0
      ? Math.round(
          candidateApplications.reduce(
            (total, application) => total + (application.hybridScore ?? 0),
            0,
          ) / candidateApplications.length,
        )
      : null;
  const ratedApplications = candidateApplications.filter(
    (application) => application.recruiterRating !== null,
  );
  const averageRecruiterRating =
    ratedApplications.length > 0
      ? Number(
          (
            ratedApplications.reduce(
              (total, application) => total + (application.recruiterRating ?? 0),
              0,
            ) / ratedApplications.length
          ).toFixed(1),
        )
      : null;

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
            <Link className="hero-secondary" href="/dashboard/applications">
              Review applications
            </Link>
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
            <li>
              {candidateApplications.length
                ? `${candidateApplications.length} linked application${candidateApplications.length === 1 ? "" : "s"}`
                : "No linked applications yet"}
            </li>
          </ul>
        </aside>
      </section>

      <section className="section-grid">
        <article className="metric-card">
          <h3>Applications</h3>
          <div className="metric-value">{candidateApplications.length}</div>
          <div className="metric-trend">Pipeline footprint</div>
          <p>See how many active hiring flows currently reference this candidate.</p>
        </article>

        <article className="metric-card">
          <h3>Resume versions</h3>
          <div className="metric-value">{resumes.length}</div>
          <div className="metric-trend">
            {currentResume ? `Current v${currentResume.version}` : "No current file"}
          </div>
          <p>Version visibility keeps recruiter reviews anchored to the right resume.</p>
        </article>

        <article className="metric-card">
          <h3>Avg hybrid score</h3>
          <div className="metric-value">{averageHybridScore === null ? "--" : averageHybridScore}</div>
          <div className="metric-trend">AI signal</div>
          <p>Aggregated application scoring gives a quick read on overall candidate momentum.</p>
        </article>

        <article className="metric-card">
          <h3>Avg recruiter rating</h3>
          <div className="metric-value">
            {averageRecruiterRating === null ? "--" : `${averageRecruiterRating}/5`}
          </div>
          <div className="metric-trend">Manual read</div>
          <p>Role-level recruiter scoring stays visible alongside AI signals and stage movement.</p>
        </article>
      </section>

      <section className="dashboard-grid candidate-detail-grid">
        <article className="section-card">
          <div className="section-heading">
            <div>
              <h2>Full profile</h2>
              <p>Contact details, recruiter context, and live resume state in one view.</p>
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
            <div className="candidate-profile-card">
              <span>Current resume</span>
              <strong>{currentResume ? currentResume.fileName : "No resume attached yet"}</strong>
            </div>
            <div className="candidate-profile-card">
              <span>Latest pipeline stage</span>
              <strong>{aiSummary.primaryApplication?.status ?? "Not in pipeline yet"}</strong>
            </div>
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Headline</span>
              <strong>
                {candidate.headline ?? "Waiting on recruiter summary or imported profile headline."}
              </strong>
            </div>
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Recruiter readout</span>
              <strong>
                {aiSummary.primaryApplication?.recruiterSummary ??
                  aiSummary.primaryApplication?.recommendationSummary ??
                  currentResume?.extractedText ??
                  "No recruiter-facing summary is available for this candidate yet."}
              </strong>
            </div>
            <div className="candidate-profile-card candidate-profile-card-wide">
              <span>Latest recruiter evaluation</span>
              <strong>
                {aiSummary.primaryApplication?.recruiterEvaluationNotes ??
                  "No manual recruiter evaluation notes are attached to this candidate yet."}
              </strong>
            </div>
          </div>
        </article>

        <article className="timeline-card">
          <h3>Profile activity</h3>
          <p>Track how fresh the profile is and which materials recruiters are reviewing right now.</p>
          <ul className="timeline-list">
            <li>
              <div>Profile created</div>
              <div className="line-item-meta">{formatCandidateDate(candidate.createdAt)}</div>
            </li>
            <li>
              <div>Last updated</div>
              <div className="line-item-meta">{formatCandidateRelativeUpdate(candidate.updatedAt)}</div>
            </li>
            <li>
              <div>Resume parsing</div>
              <div className="line-item-meta">
                {parsedResume ? "Structured resume data available" : "Showing extracted resume text only"}
              </div>
            </li>
            <li>
              <div>Application coverage</div>
              <div className="line-item-meta">
                {candidateApplications.length > 0
                  ? `Visible across ${candidateApplications.length} hiring flow${candidateApplications.length === 1 ? "" : "s"}`
                  : "No linked applications from the current recruiter workspace"}
              </div>
            </li>
          </ul>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Resume section</h2>
            <p>Current file, extracted text, and structured resume context stay together.</p>
          </div>
          <span className="section-badge">Resume</span>
        </div>

        {currentResume ? (
          <div className="application-ai-summary">
            <div className="application-ai-summary-card">
              <span>Current file</span>
              <strong>{currentResume.fileName}</strong>
            </div>
            <div className="application-ai-summary-card">
              <span>Resume summary</span>
              <strong>
                {parsedResume?.summary ??
                  currentResume.extractedText ??
                  "No structured resume summary is available for this file yet."}
              </strong>
            </div>
          </div>
        ) : (
          <div className="candidate-empty-note">Resume upload is still pending for this profile.</div>
        )}

        {parsedResume ? (
          <div className="application-insight-grid application-insight-grid-detail">
            <div className="application-insight-card">
              <span>Skills</span>
              <ul className="application-insight-list">
                {(parsedResume.skills.length > 0
                  ? parsedResume.skills
                  : ["No parsed skills were extracted from the current resume yet."]
                ).slice(0, 8).map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
            </div>

            <div className="application-insight-card">
              <span>Recent experience</span>
              <ul className="application-insight-list">
                {(parsedResume.experience.length > 0
                  ? parsedResume.experience.map((experience) =>
                      `${experience.title} at ${experience.company}`,
                    )
                  : ["Parsed experience history will appear here once resume extraction is available."]
                )
                  .slice(0, 4)
                  .map((experience) => (
                    <li key={experience}>{experience}</li>
                  ))}
              </ul>
            </div>
          </div>
        ) : null}

        {resumes.length > 0 ? (
          <div className="candidate-resume-library">
            {resumes.map((resume) => (
              <ResumeLibraryItem key={resume.id} resume={resume} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>AI summary</h2>
            <p>Recruiter-facing AI signals are aggregated from this candidate&apos;s applications.</p>
          </div>
          <span className="section-badge">AI review</span>
        </div>

        {applicationsError && candidateApplications.length === 0 ? (
          <div className="candidate-empty-note">{applicationsError}</div>
        ) : areApplicationsLoading && candidateApplications.length === 0 ? (
          <div className="candidate-empty-note">Loading linked application intelligence.</div>
        ) : candidateApplications.length === 0 ? (
          <div className="candidate-empty-note">
            AI summaries will appear once this candidate is linked to at least one application.
          </div>
        ) : (
          <>
            <div className="application-ai-summary">
              <div className="application-ai-summary-card">
                <span>Primary recruiter summary</span>
                <strong>
                  {aiSummary.primaryApplication?.recruiterSummary ??
                    "A recruiter-friendly summary has not been generated yet."}
                </strong>
              </div>

              <div className="application-ai-summary-card">
                <span>Concise recommendation</span>
                <strong>
                  {aiSummary.primaryApplication?.recommendationSummary ??
                    "A concise recommendation summary has not been generated yet."}
                </strong>
              </div>
            </div>

            <div className="application-insight-grid application-insight-grid-detail">
              <div className="application-insight-card">
                <span>Strengths</span>
                <ul className="application-insight-list">
                  {(aiSummary.strengths.length > 0
                    ? aiSummary.strengths
                    : ["AI strengths will appear here once scoring is available."]
                  ).map((strength) => (
                    <li key={strength}>{strength}</li>
                  ))}
                </ul>
              </div>

              <div className="application-insight-card">
                <span>Gaps</span>
                <ul className="application-insight-list">
                  {(aiSummary.gaps.length > 0
                    ? aiSummary.gaps
                    : ["No recruiter-facing AI gap callouts are stored for this candidate yet."]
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
                  {(aiSummary.matchedSkills.length > 0
                    ? aiSummary.matchedSkills
                    : ["Matched skills will appear as soon as AI scoring compares resume and job data."]
                  ).map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </div>

              <div className="application-insight-card">
                <span>Missing skills</span>
                <ul className="application-insight-list">
                  {(aiSummary.missingSkills.length > 0
                    ? aiSummary.missingSkills
                    : ["No missing-skill flags have been stored for this candidate yet."]
                  ).map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Application history</h2>
            <p>See every linked role, stage, score, and recent recruiter note for this candidate.</p>
          </div>
          <span className="section-badge">History</span>
        </div>

        {applicationsError && candidateApplications.length === 0 ? (
          <div className="candidate-empty-note">{applicationsError}</div>
        ) : areApplicationsLoading && candidateApplications.length === 0 ? (
          <div className="candidate-empty-note">Loading application history.</div>
        ) : candidateApplications.length === 0 ? (
          <div className="candidate-empty-note">
            This candidate is not linked to any application in the current recruiter workspace yet.
          </div>
        ) : (
          <div className="candidate-history-list">
            {candidateApplications.map((application) => (
              <article className="candidate-history-card" key={application.id}>
                <div className="candidate-history-top">
                  <div>
                    <h3>{application.job.title}</h3>
                    <div className="candidate-history-meta">
                      <span>Applied {formatApplicationDate(application.appliedAt)}</span>
                      <span>{application.source ?? "Source pending"}</span>
                      <span>{formatScoreRecommendation(application.scoreRecommendation)}</span>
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
                    <span>Semantic</span>
                    <strong>{formatApplicationScore(application.semanticScore)}</strong>
                  </div>
                  <div className="application-score-card">
                    <span>Hybrid</span>
                    <strong>{formatApplicationScore(application.hybridScore)}</strong>
                  </div>
                </div>

                <p className="candidate-headline">
                  {application.recruiterSummary ??
                    application.recommendationSummary ??
                    "No AI summary is stored for this application yet."}
                </p>

                <div className="candidate-history-note">
                  {application.recruiterEvaluationNotes ??
                    "No manual recruiter evaluation notes are saved for this application yet."}
                </div>

                <div className="candidate-history-footer">
                  <span className="line-item-meta">
                    {formatApplicationRelativeUpdate(application.updatedAt)}
                  </span>
                  <div className="candidate-resume-actions">
                    <Link className="hero-secondary" href={`/dashboard/jobs/${application.job.id}`}>
                      View job
                    </Link>
                    <Link
                      className="hero-primary"
                      href={`/dashboard/applications/${application.id}`}
                    >
                      View application
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ActivityLogPanel
        candidateId={candidate.id}
        description="See recruiter-visible actions across this candidate's profile, notes, and linked application movement."
        refreshKey={activityRefreshKey}
        title="Candidate activity"
      />

      <NotesPanel
        candidateId={candidate.id}
        description="Capture team comments, recruiter context, replies, and internal discussion threads that should travel with this candidate."
        onNoteCreated={() => setActivityRefreshKey((current) => current + 1)}
        title="Candidate comments"
      />
    </div>
  );
}

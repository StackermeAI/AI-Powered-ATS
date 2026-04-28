"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ResumeUploadField, type ResumeUploadRules } from "@/components/shared/resume-upload-field";
import {
  apiClient,
  getApiBaseUrl,
  uploadBinaryWithProgress,
  uploadFileWithProgress,
} from "@/lib/api-client";
import {
  formatEmploymentType,
  type Job,
} from "@/lib/jobs";

type PublicApplyPageProps = {
  jobId: string;
};

type PublicApplyFormState = {
  fullName: string;
  email: string;
  phone: string;
  headline: string;
};

type PublicApplicationResponse = {
  id: string;
  candidate: {
    fullName: string;
    email: string;
  };
  job: {
    id: string;
    title: string;
  };
};

type UploadedResumeResponse = {
  id: string;
  fileName: string;
  storagePath: string;
};

type SignedResumeUploadPlan = UploadedResumeResponse & {
  completeUrl: string;
  uploadUrl: string;
  uploadMethod: "PUT";
  uploadHeaders: Record<string, string>;
  expiresAt: string;
};

type ResumeUploadOutcome =
  | {
      status: "skipped";
    }
  | {
      status: "uploaded";
      fileName: string;
    }
  | {
      status: "failed";
      message: string;
    };

const initialFormState: PublicApplyFormState = {
  fullName: "",
  email: "",
  phone: "",
  headline: "",
};

export function PublicApplyPage({ jobId }: PublicApplyPageProps) {
  const [job, setJob] = useState<Job | null>(null);
  const [isLoadingJob, setIsLoadingJob] = useState(true);
  const [jobError, setJobError] = useState<string | null>(null);
  const [resumeUploadRules, setResumeUploadRules] = useState<ResumeUploadRules | null>(null);
  const [resumeRulesError, setResumeRulesError] = useState<string | null>(null);
  const [selectedResumeFile, setSelectedResumeFile] = useState<File | null>(null);
  const [resumeValidationError, setResumeValidationError] = useState<string | null>(null);
  const [resumeUploadProgress, setResumeUploadProgress] = useState<number | null>(null);
  const [resumeUploadStatus, setResumeUploadStatus] = useState<string | null>(null);
  const [formValues, setFormValues] = useState(initialFormState);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submittedApplication, setSubmittedApplication] =
    useState<PublicApplicationResponse | null>(null);
  const [resumeUploadOutcome, setResumeUploadOutcome] = useState<ResumeUploadOutcome | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadPublicApplyContext() {
      setIsLoadingJob(true);
      setJobError(null);
      setResumeRulesError(null);

      try {
        const [publishedJob, uploadRules] = await Promise.all([
          apiClient<Job>(`${getApiBaseUrl()}/jobs/public/${jobId}`),
          apiClient<ResumeUploadRules>(`${getApiBaseUrl()}/uploads/resumes/rules`).catch((error) => {
            if (isActive) {
              setResumeRulesError(
                error instanceof Error
                  ? error.message
                  : "Resume uploads are temporarily unavailable.",
              );
            }

            return null;
          }),
        ]);

        if (!isActive) {
          return;
        }

        setJob(publishedJob);
        setResumeUploadRules(uploadRules);
      } catch (error) {
        if (!isActive) {
          return;
        }

        setJobError(
          error instanceof Error
            ? error.message
            : "We could not load this published role right now.",
        );
      } finally {
        if (isActive) {
          setIsLoadingJob(false);
        }
      }
    }

    void loadPublicApplyContext();

    return () => {
      isActive = false;
    };
  }, [jobId]);

  function validateResumeFile(file: File | null) {
    if (!file) {
      return null;
    }

    if (!resumeUploadRules) {
      return "Resume uploads are temporarily unavailable. Try again in a moment.";
    }

    const normalizedFileName = file.name.trim().toLowerCase();
    const acceptedExtensions = resumeUploadRules.acceptedFormats.map((format) => format.extension);
    const matchedFormat = resumeUploadRules.acceptedFormats.find((format) =>
      normalizedFileName.endsWith(format.extension),
    );

    if (!matchedFormat) {
      return `Resume format must be one of: ${acceptedExtensions.join(", ")}.`;
    }

    if (file.type && !matchedFormat.mimeTypes.includes(file.type)) {
      return `Resume type must match ${matchedFormat.label}.`;
    }

    if (file.size > resumeUploadRules.maxFileSizeBytes) {
      return `Resume must be ${resumeUploadRules.maxFileSizeMb} MB or smaller.`;
    }

    return null;
  }

  function resolveResumeMimeType(file: File) {
    const normalizedFileName = file.name.trim().toLowerCase();
    const matchedFormat = resumeUploadRules?.acceptedFormats.find((format) =>
      normalizedFileName.endsWith(format.extension),
    );

    return file.type || matchedFormat?.mimeTypes[0] || "application/octet-stream";
  }

  function handleResumeFileChange(file: File | null) {
    setSelectedResumeFile(file);
    setResumeValidationError(validateResumeFile(file));
    setResumeUploadProgress(null);
    setResumeUploadStatus(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionError(null);
    setResumeValidationError(null);
    setResumeUploadProgress(null);
    setResumeUploadStatus(null);
    setResumeUploadOutcome(null);

    if (!formValues.fullName.trim()) {
      setSubmissionError("Please add your full name.");
      return;
    }

    if (!formValues.email.trim()) {
      setSubmissionError("Please add your email address.");
      return;
    }

    const nextResumeValidationError = validateResumeFile(selectedResumeFile);

    if (nextResumeValidationError) {
      setResumeValidationError(nextResumeValidationError);
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await apiClient<PublicApplicationResponse>(
        `${getApiBaseUrl()}/applications/public/apply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            jobId,
            fullName: formValues.fullName,
            email: formValues.email,
            phone: formValues.phone || null,
            headline: formValues.headline || null,
            source: "Career site",
          }),
        },
      );

      let nextResumeUploadOutcome: ResumeUploadOutcome = { status: "skipped" };

      if (selectedResumeFile && resumeUploadRules) {
        try {
          let uploadedResume: UploadedResumeResponse;

          if (resumeUploadRules.uploadMode === "signed") {
            setResumeUploadStatus("Preparing secure resume upload...");

            const signedUpload = await apiClient<SignedResumeUploadPlan>(
              `${getApiBaseUrl()}/uploads/public/applications/${response.id}/resume/signed-upload`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  fileName: selectedResumeFile.name,
                  mimeType: resolveResumeMimeType(selectedResumeFile),
                  fileSizeBytes: selectedResumeFile.size,
                }),
              },
            );

            setResumeUploadStatus("Uploading resume securely...");
            setResumeUploadProgress(0);

            await uploadBinaryWithProgress(signedUpload.uploadUrl, selectedResumeFile, {
              headers: signedUpload.uploadHeaders,
              method: signedUpload.uploadMethod,
              onProgress: (progressPercent) => setResumeUploadProgress(progressPercent),
            });

            uploadedResume = await apiClient<UploadedResumeResponse>(
              `${getApiBaseUrl().replace(/\/api$/, "")}${signedUpload.completeUrl}`,
              {
                method: "POST",
              },
            );
          } else {
            const formData = new FormData();
            formData.append(resumeUploadRules.fieldName, selectedResumeFile);
            setResumeUploadStatus("Uploading resume...");
            setResumeUploadProgress(0);

            uploadedResume = await uploadFileWithProgress<UploadedResumeResponse>(
              `${getApiBaseUrl()}/uploads/public/applications/${response.id}/resume`,
              formData,
              (progressPercent) => setResumeUploadProgress(progressPercent),
            );
          }

          setResumeUploadProgress(100);
          setResumeUploadStatus(
            resumeUploadRules.uploadMode === "signed"
              ? "Resume uploaded securely."
              : "Resume attached.",
          );
          nextResumeUploadOutcome = {
            status: "uploaded",
            fileName: uploadedResume.fileName,
          };
        } catch (error) {
          setResumeUploadStatus(null);
          nextResumeUploadOutcome = {
            status: "failed",
            message:
              error instanceof Error
                ? error.message
                : "Your application was submitted, but we could not attach the resume.",
          };
        }
      }

      setSubmittedApplication(response);
      setResumeUploadOutcome(nextResumeUploadOutcome);
      setFormValues(initialFormState);
      setSelectedResumeFile(null);
      setResumeValidationError(null);
    } catch (error) {
      setSubmissionError(
        error instanceof Error ? error.message : "We could not submit your application right now.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoadingJob) {
    return (
      <main className="public-jobs-page">
        <section className="public-jobs-board jobs-empty-state">
          <h2>Loading application page</h2>
          <p>We&apos;re checking that this role is still published before opening the form.</p>
        </section>
      </main>
    );
  }

  if (jobError || !job) {
    return (
      <main className="public-jobs-page">
        <section className="public-jobs-board jobs-empty-state">
          <h2>Application unavailable</h2>
          <p>{jobError ?? "This role is not currently available for public applications."}</p>
          <Link className="hero-primary" href="/jobs">
            Back to jobs
          </Link>
        </section>
      </main>
    );
  }

  if (submittedApplication) {
    return (
      <main className="public-jobs-page">
        <section className="public-jobs-board jobs-empty-state">
          <h2>Application received</h2>
          <p>
            Thanks, {submittedApplication.candidate.fullName}. Your application for{" "}
            {submittedApplication.job.title} has been submitted successfully.
          </p>
          {resumeUploadOutcome?.status === "uploaded" ? (
            <div className="upload-status-note">
              Resume attached: <strong>{resumeUploadOutcome.fileName}</strong>
            </div>
          ) : null}
          {resumeUploadOutcome?.status === "failed" ? (
            <div className="job-form-error">{resumeUploadOutcome.message}</div>
          ) : null}
          <div className="public-job-actions">
            <Link className="hero-primary" href="/jobs">
              Browse more jobs
            </Link>
            <Link className="hero-secondary" href={`/jobs/${submittedApplication.job.id}`}>
              Back to role details
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="public-jobs-page">
      <section className="public-job-detail-shell">
        <div className="public-job-detail-main">
          <span className="public-eyebrow">Apply</span>
          <h1>{job.title}</h1>
          <div className="job-card-meta">
            <span>{job.department ?? "General team"}</span>
            <span>{job.location ?? "Location flexible"}</span>
            <span>{formatEmploymentType(job.employmentType)}</span>
          </div>

          <div className="public-job-detail-body">
            <h2>Your application</h2>
            <p>
              Share the essentials below and we&apos;ll create your candidate profile as part of the
              application submission.
            </p>
            <form className="public-apply-form" onSubmit={handleSubmit}>
              <label className="job-field">
                <span>Full name</span>
                <input
                  className="job-input"
                  onChange={(event) =>
                    setFormValues((current) => ({ ...current, fullName: event.target.value }))
                  }
                  placeholder="Full name"
                  value={formValues.fullName}
                />
              </label>

              <label className="job-field">
                <span>Email</span>
                <input
                  className="job-input"
                  onChange={(event) =>
                    setFormValues((current) => ({ ...current, email: event.target.value }))
                  }
                  placeholder="Email address"
                  type="email"
                  value={formValues.email}
                />
              </label>

              <label className="job-field">
                <span>Phone</span>
                <input
                  className="job-input"
                  onChange={(event) =>
                    setFormValues((current) => ({ ...current, phone: event.target.value }))
                  }
                  placeholder="Phone number"
                  value={formValues.phone}
                />
              </label>

              <label className="job-field">
                <span>Professional headline</span>
                <input
                  className="job-input"
                  onChange={(event) =>
                    setFormValues((current) => ({ ...current, headline: event.target.value }))
                  }
                  placeholder="Frontend engineer focused on product and platform work"
                  value={formValues.headline}
                />
              </label>

              <ResumeUploadField
                disabled={isSubmitting || !resumeUploadRules}
                errorMessage={resumeValidationError}
                file={selectedResumeFile}
                isBusy={isSubmitting}
                onFileChange={handleResumeFileChange}
                progressPercent={resumeUploadProgress}
                rules={resumeUploadRules}
                rulesError={resumeRulesError}
                statusMessage={resumeUploadStatus}
              />

              {submissionError ? <div className="job-form-error">{submissionError}</div> : null}

              <div className="public-job-actions">
                <button className="hero-primary" disabled={isSubmitting} type="submit">
                  {isSubmitting
                    ? selectedResumeFile
                      ? "Submitting + uploading..."
                      : "Submitting..."
                    : "Submit application"}
                </button>
                <Link className="hero-secondary" href={`/jobs/${job.id}`}>
                  Back to role
                </Link>
              </div>
            </form>
          </div>
        </div>

        <aside className="public-job-detail-aside">
          <div className="public-stat-card">
            <span>Applying for</span>
            <strong>{job.title}</strong>
          </div>
          <div className="public-stat-card">
            <span>Form outcome</span>
            <strong>{selectedResumeFile ? "Candidate + application + resume" : "Candidate + application"}</strong>
          </div>
          <div className="public-stat-card">
            <span>Submission path</span>
            <strong>Public API</strong>
          </div>
        </aside>
      </section>
    </main>
  );
}

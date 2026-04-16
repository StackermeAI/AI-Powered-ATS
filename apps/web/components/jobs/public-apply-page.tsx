"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { apiClient, getApiBaseUrl } from "@/lib/api-client";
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
  const [formValues, setFormValues] = useState(initialFormState);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submittedApplication, setSubmittedApplication] =
    useState<PublicApplicationResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadJob() {
      setIsLoadingJob(true);
      setJobError(null);

      try {
        const publishedJob = await apiClient<Job>(`${getApiBaseUrl()}/jobs/public/${jobId}`);

        if (!isActive) {
          return;
        }

        setJob(publishedJob);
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

    void loadJob();

    return () => {
      isActive = false;
    };
  }, [jobId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionError(null);

    if (!formValues.fullName.trim()) {
      setSubmissionError("Please add your full name.");
      return;
    }

    if (!formValues.email.trim()) {
      setSubmissionError("Please add your email address.");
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

      setSubmittedApplication(response);
      setFormValues(initialFormState);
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
                  placeholder="Jane Doe"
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
                  placeholder="jane@example.com"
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
                  placeholder="+1 (555) 123 4567"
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

              {submissionError ? <div className="job-form-error">{submissionError}</div> : null}

              <div className="public-job-actions">
                <button className="hero-primary" disabled={isSubmitting} type="submit">
                  {isSubmitting ? "Submitting..." : "Submit application"}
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
            <strong>Candidate + application</strong>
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

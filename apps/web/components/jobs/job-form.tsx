"use client";

import Link from "next/link";
import { useState } from "react";
import {
  EMPLOYMENT_TYPES,
  formatEmploymentType,
  type CreateJobInput,
  type EmploymentType,
  type Job,
} from "@/lib/jobs";

type JobFormProps = {
  mode: "create" | "edit";
  initialJob?: Pick<Job, "title" | "department" | "location" | "employmentType" | "description">;
  submitLabel: string;
  cancelHref: string;
  helperText: string;
  isSubmitting?: boolean;
  onSubmit: (input: CreateJobInput) => Promise<void> | void;
};

type JobFormState = {
  title: string;
  department: string;
  location: string;
  employmentType: EmploymentType | "";
  description: string;
};

function getInitialState(initialJob?: JobFormProps["initialJob"]): JobFormState {
  return {
    title: initialJob?.title ?? "",
    department: initialJob?.department ?? "",
    location: initialJob?.location ?? "",
    employmentType: initialJob?.employmentType ?? "",
    description: initialJob?.description ?? "",
  };
}

export function JobForm({
  mode,
  initialJob,
  submitLabel,
  cancelHref,
  helperText,
  isSubmitting = false,
  onSubmit,
}: JobFormProps) {
  const [values, setValues] = useState(() => getInitialState(initialJob));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!values.title.trim()) {
      setErrorMessage("Add a job title before saving.");
      return;
    }

    if (!values.description.trim()) {
      setErrorMessage("Add a clear job description before saving.");
      return;
    }

    if (values.description.trim().length < 20) {
      setErrorMessage("Job description must be at least 20 characters long.");
      return;
    }

    try {
      await onSubmit({
        title: values.title,
        department: values.department || null,
        location: values.location || null,
        employmentType: values.employmentType || null,
        description: values.description,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "We could not save the job right now.",
      );
    }
  }

  return (
    <form className="job-form-shell" onSubmit={handleSubmit}>
      <section className="hero-card">
        <div>
          <span className="section-badge">{mode === "create" ? "New role" : "Edit role"}</span>
          <h2>
            {mode === "create"
              ? "Shape a role recruiters can move fast on"
              : "Refine the role without losing momentum"}
          </h2>
          <p>{helperText}</p>
        </div>
        <aside className="hero-aside">
          <strong>What strong jobs include</strong>
          <ul>
            <li>A sharp title candidates will recognize immediately.</li>
            <li>Location and employment details recruiters can share quickly.</li>
            <li>Enough description context that screening stays consistent.</li>
          </ul>
        </aside>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Role setup</h2>
            <p>
              Keep the brief structured enough that recruiters and hiring managers stay aligned.
            </p>
          </div>
          <span className="section-badge">Form</span>
        </div>

        <div className="job-form-grid">
          <label className="job-field">
            <span>Job title</span>
            <input
              className="job-input"
              name="title"
              onChange={(event) =>
                setValues((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="Job title"
              value={values.title}
            />
          </label>

          <label className="job-field">
            <span>Department</span>
            <input
              className="job-input"
              name="department"
              onChange={(event) =>
                setValues((current) => ({ ...current, department: event.target.value }))
              }
              placeholder="Department"
              value={values.department}
            />
          </label>

          <label className="job-field">
            <span>Location</span>
            <input
              className="job-input"
              name="location"
              onChange={(event) =>
                setValues((current) => ({ ...current, location: event.target.value }))
              }
              placeholder="Location"
              value={values.location}
            />
          </label>

          <label className="job-field">
            <span>Employment type</span>
            <select
              className="job-select"
              name="employmentType"
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  employmentType: event.target.value as EmploymentType | "",
                }))
              }
              value={values.employmentType}
            >
              <option value="">Select type</option>
              {EMPLOYMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {formatEmploymentType(type)}
                </option>
              ))}
            </select>
          </label>

          <label className="job-field job-field-full">
            <span>Description</span>
            <textarea
              className="job-textarea"
              name="description"
              onChange={(event) =>
                setValues((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="Describe the mission, responsibilities, and what good outcomes look like."
              rows={10}
              value={values.description}
            />
          </label>
        </div>

        {errorMessage ? <div className="job-form-error">{errorMessage}</div> : null}

        <div className="job-form-actions">
          <button className="hero-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
          <Link className="hero-secondary" href={cancelHref}>
            Cancel
          </Link>
        </div>
      </section>
    </form>
  );
}

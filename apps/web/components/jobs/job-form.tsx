"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  EMPLOYMENT_TYPES,
  formatEmploymentType,
  type CreateJobInput,
  type EmploymentType,
  type Job,
} from "@/lib/jobs";

type JobFormProps = {
  mode: "create" | "edit";
  initialJob?: Pick<
    Job,
    | "id"
    | "title"
    | "slug"
    | "department"
    | "location"
    | "employmentType"
    | "description"
    | "requiredSkills"
  >;
  submitLabel: string;
  cancelHref: string;
  helperText: string;
  isSubmitting?: boolean;
  onCheckSlugAvailability?: (
    slug: string,
    excludeJobId?: string,
  ) => Promise<{ available: boolean; reserved: boolean; slug: string; suggestion: string }>;
  onSubmit: (input: CreateJobInput) => Promise<void> | void;
};

type JobFormState = {
  title: string;
  slug: string;
  department: string;
  location: string;
  employmentType: EmploymentType | "";
  description: string;
};

const createDraftStorageKey = "stackermeai:create-job-draft";

const jobTemplates: Array<{
  title: string;
  department: string;
  employmentType: EmploymentType;
  description: string;
}> = [
  {
    title: "Backend Engineer",
    department: "Engineering",
    employmentType: "FULL_TIME",
    description:
      "We are looking for a Backend Engineer to design reliable APIs, own service quality, and collaborate with product teams. Required skills include Java, Spring Boot, PostgreSQL, REST APIs, cloud deployment, testing, and production troubleshooting.",
  },
  {
    title: "Frontend Engineer",
    department: "Engineering",
    employmentType: "FULL_TIME",
    description:
      "We are looking for a Frontend Engineer to build polished product experiences with React, TypeScript, accessible UI patterns, API integration, performance tuning, and close collaboration with design and backend teams.",
  },
  {
    title: "Full Stack Engineer",
    department: "Engineering",
    employmentType: "FULL_TIME",
    description:
      "We are looking for a Full Stack Engineer to deliver features across frontend and backend systems. Required skills include React, TypeScript, Node.js, SQL, API design, testing, debugging, and pragmatic product thinking.",
  },
  {
    title: "QA Engineer",
    department: "Quality",
    employmentType: "FULL_TIME",
    description:
      "We are looking for a QA Engineer to improve release confidence through test planning, manual and automated testing, regression coverage, bug investigation, API testing, and clear collaboration with engineering teams.",
  },
];

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getInitialState(initialJob?: JobFormProps["initialJob"]): JobFormState {
  return {
    title: initialJob?.title ?? "",
    slug: initialJob?.slug ?? "",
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
  onCheckSlugAvailability,
  onSubmit,
}: JobFormProps) {
  const [values, setValues] = useState(() => {
    if (mode === "create" && typeof window !== "undefined") {
      try {
        const storedDraft = window.localStorage.getItem(createDraftStorageKey);

        if (storedDraft) {
          return { ...getInitialState(initialJob), ...JSON.parse(storedDraft) } as JobFormState;
        }
      } catch {
        // Fall back to an empty draft when local storage is unavailable.
      }
    }

    return getInitialState(initialJob);
  });
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(Boolean(initialJob?.slug));
  const [slugStatus, setSlugStatus] = useState<{
    available: boolean;
    reserved: boolean;
    slug: string;
    suggestion: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const readinessItems = useMemo(
    () => [
      {
        id: "title",
        label: "Clear job title",
        completed: values.title.trim().length >= 2,
      },
      {
        id: "department",
        label: "Department or team",
        completed: values.department.trim().length >= 2,
      },
      {
        id: "location",
        label: "Location or remote policy",
        completed: values.location.trim().length >= 2,
      },
      {
        id: "employmentType",
        label: "Employment type",
        completed: Boolean(values.employmentType),
      },
      {
        id: "description",
        label: "Detailed role description",
        completed: values.description.trim().length >= 120,
      },
      {
        id: "skills",
        label: "Skills included for AI matching",
        completed:
          (mode === "edit" && initialJob?.description === values.description
            ? initialJob.requiredSkills.length > 0
            : false) ||
          /skill|java|react|node|spring|sql|aws|python|typescript|testing/i.test(
            values.description,
          ),
      },
    ],
    [values],
  );

  useEffect(() => {
    if (isSlugManuallyEdited) {
      return;
    }

    setValues((current) => ({ ...current, slug: slugify(current.title) }));
  }, [isSlugManuallyEdited, values.title]);

  useEffect(() => {
    if (mode !== "create") {
      return;
    }

    window.localStorage.setItem(createDraftStorageKey, JSON.stringify(values));
  }, [mode, values]);

  useEffect(() => {
    if (!onCheckSlugAvailability || values.slug.length < 2) {
      setSlugStatus(null);
      return;
    }

    let isActive = true;
    const timeout = window.setTimeout(() => {
      void onCheckSlugAvailability(values.slug, initialJob?.id)
        .then((result) => {
          if (isActive) {
            setSlugStatus(result);
          }
        })
        .catch(() => {
          if (isActive) {
            setSlugStatus(null);
          }
        });
    }, 350);

    return () => {
      isActive = false;
      window.clearTimeout(timeout);
    };
  }, [initialJob?.id, onCheckSlugAvailability, values.slug]);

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
        slug: values.slug || undefined,
        department: values.department || null,
        location: values.location || null,
        employmentType: values.employmentType || null,
        description: values.description,
      });

      if (mode === "create") {
        window.localStorage.removeItem(createDraftStorageKey);
      }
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
          <strong>Publish readiness</strong>
          <ul>
            {readinessItems.map((item) => (
              <li key={item.id}>{item.completed ? "Done" : "Needs work"}: {item.label}</li>
            ))}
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

        {mode === "create" ? (
          <div className="job-template-row">
            {jobTemplates.map((template) => (
              <button
                className="hero-secondary"
                key={template.title}
                onClick={() => {
                  setIsSlugManuallyEdited(false);
                  setValues((current) => ({
                    ...current,
                    ...template,
                    location: current.location,
                  }));
                }}
                type="button"
              >
                {template.title}
              </button>
            ))}
          </div>
        ) : null}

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
            <span>Public URL</span>
            <input
              className="job-input"
              name="slug"
              onChange={(event) => {
                setIsSlugManuallyEdited(true);
                setValues((current) => ({ ...current, slug: slugify(event.target.value) }));
              }}
              placeholder="senior-java-engineer"
              value={values.slug}
            />
            {slugStatus ? (
              <small className={slugStatus.available ? "job-field-note" : "job-form-error"}>
                {slugStatus.available
                  ? `/jobs/${slugStatus.slug} is available`
                  : `That URL is unavailable. Try ${slugStatus.suggestion}.`}
              </small>
            ) : null}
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

        <section className="job-preview-panel">
          <div>
            <span className="section-badge">Public preview</span>
            <h3>{values.title || "Untitled role"}</h3>
            <p>{values.description || "The public job description preview will appear here."}</p>
            <div className="job-card-meta">
              <span>{values.department || "General team"}</span>
              <span>{values.location || "Location flexible"}</span>
              <span>{formatEmploymentType(values.employmentType || null)}</span>
            </div>
          </div>
          <aside>
            <strong>After saving</strong>
            <span>Review the draft, publish when ready, then share /jobs/{values.slug || "job-url"}.</span>
          </aside>
        </section>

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

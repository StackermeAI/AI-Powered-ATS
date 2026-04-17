"use client";

import { useId, useRef } from "react";

export type ResumeUploadRules = {
  fieldName: string;
  uploadMode: "server" | "signed";
  maxFileSizeBytes: number;
  maxFileSizeMb: number;
  acceptedFormats: Array<{
    extension: string;
    label: string;
    mimeTypes: string[];
  }>;
};

type ResumeUploadFieldProps = {
  disabled?: boolean;
  errorMessage?: string | null;
  file: File | null;
  isBusy?: boolean;
  onFileChange: (file: File | null) => void;
  progressPercent?: number | null;
  rules: ResumeUploadRules | null;
  rulesError?: string | null;
  statusMessage?: string | null;
};

function formatFileSize(sizeInBytes: number) {
  if (sizeInBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(sizeInBytes / 1024))} KB`;
  }

  return `${(sizeInBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ResumeUploadField({
  disabled = false,
  errorMessage = null,
  file,
  isBusy = false,
  onFileChange,
  progressPercent = null,
  rules,
  rulesError = null,
  statusMessage = null,
}: ResumeUploadFieldProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const acceptValue = rules
    ? Array.from(
        new Set(
          rules.acceptedFormats.flatMap((format) => [format.extension, ...format.mimeTypes]),
        ),
      ).join(",")
    : ".pdf,.doc,.docx";
  const helperMessage = rules
    ? `${rules.acceptedFormats.map((format) => format.label).join(", ")} up to ${rules.maxFileSizeMb} MB`
    : "Loading accepted formats and size limits...";

  function handleRemoveFile() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    onFileChange(null);
  }

  return (
    <div className="job-field">
      <div className="upload-field-heading">
        <span>Resume</span>
        <small>{helperMessage}</small>
      </div>

      <div className={`upload-field-shell${errorMessage || rulesError ? " is-invalid" : ""}`}>
        <div className="upload-field-copy">
          <strong>{file ? file.name : "Attach a resume for this application"}</strong>
          <span>
            {file
              ? `${formatFileSize(file.size)}${file.type ? ` • ${file.type}` : ""}`
              : "PDF, DOC, and DOCX files are supported."}
          </span>
        </div>

        <div className="upload-field-actions">
          <label className="hero-secondary candidate-inline-link" htmlFor={inputId}>
            {file ? "Replace file" : "Choose file"}
          </label>
          {file ? (
            <button
              className="hero-secondary candidate-inline-link"
              disabled={disabled || isBusy}
              onClick={handleRemoveFile}
              type="button"
            >
              Remove
            </button>
          ) : null}
        </div>

        <input
          accept={acceptValue}
          className="upload-field-input"
          disabled={disabled || isBusy}
          id={inputId}
          onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
          ref={fileInputRef}
          type="file"
        />
      </div>

      {typeof progressPercent === "number" ? (
        <div className="upload-progress-shell" aria-live="polite">
          <div className="upload-progress-track">
            <div className="upload-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>
          <span>{progressPercent}% uploaded</span>
        </div>
      ) : null}

      {statusMessage ? <div className="upload-status-note">{statusMessage}</div> : null}
      {rulesError ? <div className="job-form-error">{rulesError}</div> : null}
      {errorMessage ? <div className="job-form-error">{errorMessage}</div> : null}
    </div>
  );
}

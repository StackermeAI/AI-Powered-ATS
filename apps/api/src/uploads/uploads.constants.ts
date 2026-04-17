import * as path from "node:path";

export const RESUME_UPLOAD_FIELD_NAME = "file";
export const DEFAULT_UPLOAD_STORAGE_DIR = "storage/uploads";
export const DEFAULT_RESUME_MAX_FILE_SIZE_MB = 5;
const BYTES_IN_MB = 1024 * 1024;

export const ACCEPTED_RESUME_FORMATS = [
  {
    extension: ".pdf",
    label: "PDF",
    mimeTypes: ["application/pdf"],
  },
  {
    extension: ".doc",
    label: "DOC",
    mimeTypes: ["application/msword"],
  },
  {
    extension: ".docx",
    label: "DOCX",
    mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  },
] as const;

export const ACCEPTED_RESUME_EXTENSIONS = ACCEPTED_RESUME_FORMATS.map((format) => format.extension);
export const ACCEPTED_RESUME_MIME_TYPES = ACCEPTED_RESUME_FORMATS.flatMap((format) => format.mimeTypes);

export function getResumeUploadMaxFileSizeBytes() {
  const rawValue = process.env.UPLOAD_MAX_FILE_SIZE_MB;
  const parsedValue =
    rawValue && rawValue.trim().length > 0 ? Number(rawValue) : DEFAULT_RESUME_MAX_FILE_SIZE_MB;
  const maxFileSizeMb =
    Number.isFinite(parsedValue) && parsedValue > 0
      ? parsedValue
      : DEFAULT_RESUME_MAX_FILE_SIZE_MB;

  return Math.floor(maxFileSizeMb * BYTES_IN_MB);
}

export function getResumeUploadRules() {
  const maxFileSizeBytes = getResumeUploadMaxFileSizeBytes();

  return {
    fieldName: RESUME_UPLOAD_FIELD_NAME,
    maxFileSizeBytes,
    maxFileSizeMb: Number((maxFileSizeBytes / BYTES_IN_MB).toFixed(2)),
    acceptedFormats: ACCEPTED_RESUME_FORMATS.map((format) => ({
      extension: format.extension,
      label: format.label,
      mimeTypes: [...format.mimeTypes],
    })),
  };
}

export function getUploadsStorageRoot() {
  const configuredPath = process.env.UPLOAD_STORAGE_DIR?.trim();
  const relativePath =
    configuredPath && configuredPath.length > 0 ? configuredPath : DEFAULT_UPLOAD_STORAGE_DIR;

  return path.resolve(process.cwd(), relativePath);
}

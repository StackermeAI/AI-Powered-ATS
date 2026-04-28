import * as path from "node:path";

export const RESUME_UPLOAD_FIELD_NAME = "file";
export const DEFAULT_UPLOAD_STORAGE_DIR = "storage/uploads";
export const DEFAULT_RESUME_MAX_FILE_SIZE_MB = 5;
export const DEFAULT_FILE_STORAGE_PROVIDER = "local";
export const DEFAULT_S3_KEY_PREFIX = "ats";
export const DEFAULT_S3_SIGNED_URL_EXPIRES_IN_SECONDS = 900;
export const MAX_S3_SIGNED_URL_EXPIRES_IN_SECONDS = 3600;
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

export type FileStorageProvider = "local" | "s3";
export type ResumeUploadMode = "server" | "signed";

export function getFileStorageProvider(): FileStorageProvider {
  return process.env.FILE_STORAGE_PROVIDER === "s3" ? "s3" : "local";
}

export function getResumeUploadMode(): ResumeUploadMode {
  return getFileStorageProvider() === "s3" ? "signed" : "server";
}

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
    uploadMode: getResumeUploadMode(),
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

export function getS3BucketName() {
  return process.env.S3_BUCKET_NAME?.trim() ?? "";
}

export function getS3Region() {
  return process.env.S3_REGION?.trim() ?? "";
}

export function getS3Endpoint() {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  return endpoint && endpoint.length > 0 ? endpoint : undefined;
}

export function getS3ForcePathStyle() {
  return process.env.S3_FORCE_PATH_STYLE === "true";
}

export function getS3KeyPrefix() {
  const prefix = process.env.S3_KEY_PREFIX?.trim();
  return prefix && prefix.length > 0 ? prefix : DEFAULT_S3_KEY_PREFIX;
}

export function getS3ServerSideEncryption(): "AES256" | "aws:kms" | undefined {
  const value = process.env.S3_SERVER_SIDE_ENCRYPTION?.trim();

  return value === "AES256" || value === "aws:kms" ? value : undefined;
}

export function getS3KmsKeyId() {
  const value = process.env.S3_KMS_KEY_ID?.trim();

  return value && value.length > 0 ? value : undefined;
}

export function getSignedUrlExpiresInSeconds() {
  const rawValue = process.env.S3_SIGNED_URL_EXPIRES_IN_SECONDS;
  const parsedValue =
    rawValue && rawValue.trim().length > 0
      ? Number(rawValue)
      : DEFAULT_S3_SIGNED_URL_EXPIRES_IN_SECONDS;

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return DEFAULT_S3_SIGNED_URL_EXPIRES_IN_SECONDS;
  }

  return Math.min(Math.floor(parsedValue), MAX_S3_SIGNED_URL_EXPIRES_IN_SECONDS);
}

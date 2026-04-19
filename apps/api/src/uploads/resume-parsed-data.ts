import type { ResumeParseResult } from "@ai-powered-ats/ai";

export function parseStoredResumeData(value: unknown): ResumeParseResult | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as ResumeParseResult;
}

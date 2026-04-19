import { Injectable } from "@nestjs/common";
import type { ResumeParseResult } from "@ai-powered-ats/ai";

type JobEmbeddingContentInput = {
  title: string;
  department: string | null;
  location: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
};

type ResumeEmbeddingContentInput = {
  fileName: string;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
};

type CandidateEmbeddingContentInput = {
  fullName: string;
  email: string;
  phone: string | null;
  headline: string | null;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
};

@Injectable()
export class EmbeddingContentService {
  buildJobContent(input: JobEmbeddingContentInput) {
    return this.normalizeContent(
      [
        `Job title: ${input.title}`,
        input.department ? `Department: ${input.department}` : null,
        input.location ? `Location: ${input.location}` : null,
        input.employmentType ? `Employment type: ${input.employmentType}` : null,
        input.experienceLevel ? `Experience level: ${input.experienceLevel}` : null,
        input.requiredSkills.length > 0
          ? `Required skills: ${input.requiredSkills.join(", ")}`
          : null,
        input.preferredSkills.length > 0
          ? `Preferred skills: ${input.preferredSkills.join(", ")}`
          : null,
        `Description:\n${input.description}`,
      ]
        .filter((value): value is string => Boolean(value))
        .join("\n\n"),
    );
  }

  buildResumeContent(input: ResumeEmbeddingContentInput) {
    const parsedSummary = input.parsedData
      ? [
          `Candidate: ${input.parsedData.fullName}`,
          input.parsedData.summary ? `Summary: ${input.parsedData.summary}` : null,
          input.parsedData.location ? `Location: ${input.parsedData.location}` : null,
          input.parsedData.skills.length > 0
            ? `Skills: ${input.parsedData.skills.join(", ")}`
            : null,
        ]
          .filter((value): value is string => Boolean(value))
          .join("\n")
      : null;

    return this.normalizeContent(
      [
        `Resume file: ${input.fileName}`,
        parsedSummary,
        input.extractedText ? `Extracted text:\n${input.extractedText}` : null,
      ]
        .filter((value): value is string => Boolean(value))
        .join("\n\n"),
    );
  }

  buildCandidateContent(input: CandidateEmbeddingContentInput) {
    const parsedResumeSummary = input.parsedData
      ? [
          input.parsedData.summary ? `Summary: ${input.parsedData.summary}` : null,
          input.parsedData.location ? `Location: ${input.parsedData.location}` : null,
          input.parsedData.skills.length > 0
            ? `Skills: ${input.parsedData.skills.join(", ")}`
            : null,
          input.parsedData.experience.length > 0
            ? `Experience: ${input.parsedData.experience
                .map((entry) => `${entry.title} at ${entry.company}`)
                .join("; ")}`
            : null,
          input.parsedData.education.length > 0
            ? `Education: ${input.parsedData.education
                .map((entry) => `${entry.degree} at ${entry.institution}`)
                .join("; ")}`
            : null,
        ]
          .filter((value): value is string => Boolean(value))
          .join("\n")
      : null;

    return this.normalizeContent(
      [
        `Candidate name: ${input.fullName}`,
        `Email: ${input.email}`,
        input.phone ? `Phone: ${input.phone}` : null,
        input.headline ? `Headline: ${input.headline}` : null,
        parsedResumeSummary,
        input.extractedText ? `Resume text:\n${input.extractedText}` : null,
      ]
        .filter((value): value is string => Boolean(value))
        .join("\n\n"),
    );
  }

  private normalizeContent(content: string) {
    return content
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/[^\S\n]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
}

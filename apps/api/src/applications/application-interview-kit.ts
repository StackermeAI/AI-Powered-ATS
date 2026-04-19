import type { Prisma } from "@ai-powered-ats/db";
import type { InterviewPlan, InterviewQuestionCategory } from "@ai-powered-ats/ai";

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isDefined<T>(value: T | null): value is T {
  return value !== null;
}

export function parseStoredInterviewKit(value: Prisma.JsonValue | null | undefined): InterviewPlan | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const opening = candidate.opening;
  const focusAreas = candidate.focusAreas;
  const questions = candidate.questions;
  const scorecard = candidate.scorecard;

  if (typeof opening !== "string" || !isStringArray(focusAreas)) {
    return null;
  }

  if (!Array.isArray(questions) || !Array.isArray(scorecard)) {
    return null;
  }

  const normalizedQuestions = questions.map((question) => {
    if (!question || typeof question !== "object" || Array.isArray(question)) {
      return null;
    }

    const entry = question as Record<string, unknown>;
    const category = entry.category;

    if (
      (category !== "technical" && category !== "behavioral")
      || typeof entry.question !== "string"
      || typeof entry.competency !== "string"
      || typeof entry.rationale !== "string"
    ) {
      return null;
    }

    const normalizedCategory = category as InterviewQuestionCategory;

    return {
      category: normalizedCategory,
      question: entry.question,
      competency: entry.competency,
      rationale: entry.rationale,
    };
  });

  const normalizedScorecard = scorecard.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return null;
    }

    const entry = item as Record<string, unknown>;

    if (typeof entry.competency !== "string" || typeof entry.whatGoodLooksLike !== "string") {
      return null;
    }

    return {
      competency: entry.competency,
      whatGoodLooksLike: entry.whatGoodLooksLike,
    };
  });

  if (normalizedQuestions.some((question) => question === null)) {
    return null;
  }

  if (normalizedScorecard.some((item) => item === null)) {
    return null;
  }

  return {
    opening,
    focusAreas,
    questions: normalizedQuestions.filter(isDefined),
    scorecard: normalizedScorecard.filter(isDefined),
  };
}

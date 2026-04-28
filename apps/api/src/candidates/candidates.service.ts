import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { EmbeddingService } from "@ai-powered-ats/ai";
import type { ResumeParseResult } from "@ai-powered-ats/ai";
import { EmbeddingEntityType } from "@ai-powered-ats/db";
import type { Candidate } from "@ai-powered-ats/db";
import type { Prisma } from "@ai-powered-ats/db";

import { ActivityService } from "../activity/activity.service";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { BillingService } from "../billing/billing.service";
import { EmbeddingContentService } from "../modules/ai/embedding-content.service";
import { PrismaService } from "../prisma/prisma.service";
import { BullMqProducerService } from "../queue/bullmq-producer.service";
import { CreateCandidateDto } from "./dto/create-candidate.dto";
import { SearchCandidatesDto } from "./dto/search-candidates.dto";
import {
  parseStoredResumeData,
  parseStoredResumeParseState,
  type ResumeParseStatus,
} from "../uploads/resume-parsed-data";

export type SerializedResume = {
  id: string;
  candidateId: string;
  applicationId: string | null;
  fileName: string;
  fileUrl: string;
  previewUrl: string | null;
  canPreview: boolean;
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  version: number;
  isCurrent: boolean;
  parseStatus: ResumeParseStatus;
  parseError: string | null;
  parseStartedAt: string | null;
  parseCompletedAt: string | null;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
  createdAt: string;
};

export type SerializedCandidate = {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  phone: string | null;
  headline: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SerializedCandidateProfile = SerializedCandidate & {
  resumes: SerializedResume[];
  currentResume: SerializedResume | null;
};

export type SerializedCandidateSearchResult = SerializedCandidate & {
  currentResume: SerializedResume | null;
  resumes: SerializedResume[];
  search: {
    matchedBy: Array<"name" | "skills" | "semantic">;
    semanticScore: number | null;
    matchedSkills: string[];
  };
};

type ResumeRecord = {
  id: string;
  candidateId: string;
  fileName: string;
  fileUrl: string;
  extractedText: string | null;
  parsedData?: Prisma.JsonValue | null;
  createdAt: Date;
  applicationId?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  storagePath?: string | null;
  version?: number | null;
  isCurrent?: boolean | null;
};

@Injectable()
export class CandidatesService {
  private readonly logger = new Logger(CandidatesService.name);
  private readonly embeddingService = new EmbeddingService();

  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
    private readonly bullMqProducerService: BullMqProducerService,
    private readonly embeddingContentService: EmbeddingContentService,
    private readonly billingService: BillingService,
  ) {}

  async createCandidate(currentUser: AuthenticatedUser, createCandidateDto: CreateCandidateDto) {
    await this.billingService.assertWithinLimit(currentUser.organizationId, "candidates");
    const input = this.validateCreateCandidateInput(createCandidateDto);
    const existingCandidate = await this.prisma.candidate.findFirst({
      where: {
        organizationId: currentUser.organizationId,
        email: input.email,
      },
    });

    if (existingCandidate) {
      throw new ConflictException("A candidate with that email already exists in this organization");
    }

    const candidate = await this.prisma.$transaction(async (tx) => {
      const createdCandidate = await tx.candidate.create({
        data: {
          organizationId: currentUser.organizationId,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          headline: input.headline,
        },
      });

      await this.activityService.logCandidateAdded(
        {
          organizationId: currentUser.organizationId,
          actorId: currentUser.id,
          candidateId: createdCandidate.id,
          candidateName: createdCandidate.fullName,
          candidateEmail: createdCandidate.email,
        },
        tx,
      );

      return createdCandidate;
    });
    await this.enqueueCandidateEmbeddingRefresh(candidate);

    return this.serializeCandidate(candidate);
  }

  async listCandidates(currentUser: AuthenticatedUser, searchCandidatesDto?: SearchCandidatesDto) {
    const filters = this.validateSearchInput(searchCandidatesDto);

    const candidates = await this.prisma.candidate.findMany({
      where: {
        organizationId: currentUser.organizationId,
        ...(filters.nameQuery || filters.skillTerms.length > 0
          ? {
              OR: [
                ...(filters.nameQuery
                  ? [
                      {
                        fullName: {
                          contains: filters.nameQuery,
                          mode: "insensitive" as const,
                        },
                      },
                    ]
                  : []),
                ...(filters.skillTerms.length > 0
                  ? [
                      {
                        resumes: {
                          some: {
                            OR: [
                              {
                                extractedText: {
                                  contains: filters.skillTerms.join(" "),
                                  mode: "insensitive" as const,
                                },
                              },
                              ...filters.skillTerms.map((skill) => ({
                                parsedData: {
                                  path: ["skills"],
                                  array_contains: skill,
                                },
                              })),
                            ],
                          },
                        },
                      },
                      {
                        headline: {
                          contains: filters.skillTerms.join(" "),
                          mode: "insensitive" as const,
                        },
                      },
                    ]
                  : []),
              ],
            }
          : {}),
      },
      include: {
        resumes: {
          orderBy: [
            { isCurrent: "desc" },
            { version: "desc" },
            { createdAt: "desc" },
          ],
        },
      },
      orderBy: [
        { createdAt: "desc" },
        { fullName: "asc" },
      ],
    });

    if (!filters.hasSearch) {
      return candidates.map((candidate) => this.serializeCandidateProfile(candidate));
    }

    const semanticScores = filters.semanticEnabled && filters.semanticQuery
      ? await this.computeSemanticScores(currentUser.organizationId, filters.semanticQuery)
      : new Map<string, number>();

    const searchResults = candidates
      .map((candidate) =>
        this.serializeCandidateSearchResult(
          candidate,
          filters.nameQuery,
          filters.skillTerms,
          semanticScores.get(candidate.id) ?? null,
        ),
      )
      .filter((candidate) => candidate.search.matchedBy.length > 0)
      .sort((left, right) => {
        const rightSemanticScore = right.search.semanticScore ?? Number.NEGATIVE_INFINITY;
        const leftSemanticScore = left.search.semanticScore ?? Number.NEGATIVE_INFINITY;

        if (rightSemanticScore !== leftSemanticScore) {
          return rightSemanticScore - leftSemanticScore;
        }

        return compareCandidateNames(left.fullName, right.fullName);
      });

    return searchResults.slice(0, filters.limit);
  }

  async listCandidatesByOrganization(organizationId: string, currentUser: AuthenticatedUser) {
    if (organizationId !== currentUser.organizationId) {
      throw new NotFoundException("Organization not found");
    }

    const candidates = await this.prisma.candidate.findMany({
      where: { organizationId },
      orderBy: [
        { createdAt: "desc" },
        { fullName: "asc" },
      ],
    });

    return candidates.map((candidate) => this.serializeCandidate(candidate));
  }

  async getCandidateById(id: string, currentUser: AuthenticatedUser) {
    const candidate = await this.findOrganizationCandidateOrFail(id, currentUser.organizationId);

    return this.serializeCandidateProfile(candidate);
  }

  private async findOrganizationCandidateOrFail(id: string, organizationId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        resumes: {
          orderBy: [
            { isCurrent: "desc" },
            { version: "desc" },
            { createdAt: "desc" },
          ],
        },
      },
    });

    if (!candidate) {
      throw new NotFoundException("Candidate not found");
    }

    return candidate;
  }

  private validateCreateCandidateInput(createCandidateDto: CreateCandidateDto) {
    return {
      fullName: this.requireString(createCandidateDto?.fullName, "fullName", 2),
      email: this.normalizeEmail(createCandidateDto?.email),
      phone: this.normalizeOptionalString(createCandidateDto?.phone, "phone", 5),
      headline: this.normalizeOptionalString(createCandidateDto?.headline, "headline", 2),
    };
  }

  private validateSearchInput(searchCandidatesDto?: SearchCandidatesDto) {
    const nameQuery = this.normalizeOptionalString(searchCandidatesDto?.q, "q", 2) ?? null;
    const skillTerms = this.normalizeSkillTerms(searchCandidatesDto?.skills);
    const semanticEnabled = this.normalizeBooleanFlag(searchCandidatesDto?.semantic);
    const limit = this.normalizeOptionalLimit(searchCandidatesDto?.limit);
    const keywordQuery = nameQuery ?? skillTerms.join(" ").trim();
    const semanticQuery = semanticEnabled ? (keywordQuery || null) : null;

    return {
      nameQuery,
      skillTerms,
      semanticEnabled,
      semanticQuery,
      limit,
      hasSearch: Boolean(nameQuery || skillTerms.length > 0 || semanticEnabled),
    };
  }

  private normalizeEmail(value: unknown) {
    const email = this.requireString(value, "email", 5).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("email must be a valid email address");
    }

    return email;
  }

  private normalizeOptionalString(value: unknown, fieldName: string, minLength = 1) {
    if (value === undefined) {
      return undefined;
    }

    if (value === null) {
      return null;
    }

    if (typeof value !== "string") {
      throw new BadRequestException(`${fieldName} must be a string`);
    }

    const normalized = value.trim();

    if (normalized.length === 0) {
      return null;
    }

    if (normalized.length < minLength) {
      throw new BadRequestException(
        `${fieldName} must be at least ${minLength} characters long`,
      );
    }

    return normalized;
  }

  private normalizeSkillTerms(value: unknown) {
    if (value === undefined || value === null || value === "") {
      return [];
    }

    if (typeof value !== "string") {
      throw new BadRequestException("skills must be a comma-separated string");
    }

    return value
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length >= 2)
      .slice(0, 10);
  }

  private normalizeBooleanFlag(value: unknown) {
    if (value === undefined || value === null || value === "") {
      return false;
    }

    if (typeof value !== "string") {
      throw new BadRequestException("semantic must be a string flag");
    }

    return value === "true";
  }

  private normalizeOptionalLimit(value: unknown) {
    if (value === undefined || value === null || value === "") {
      return 25;
    }

    if (typeof value !== "string") {
      throw new BadRequestException("limit must be a string");
    }

    const parsedLimit = Number.parseInt(value, 10);

    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      throw new BadRequestException("limit must be an integer between 1 and 50");
    }

    return parsedLimit;
  }

  private requireString(value: unknown, fieldName: string, minLength = 1) {
    if (typeof value !== "string") {
      throw new BadRequestException(`${fieldName} is required`);
    }

    const normalized = value.trim();

    if (normalized.length < minLength) {
      throw new BadRequestException(
        `${fieldName} must be at least ${minLength} characters long`,
      );
    }

    return normalized;
  }

  private serializeCandidate(candidate: Candidate): SerializedCandidate {
    return {
      id: candidate.id,
      organizationId: candidate.organizationId,
      fullName: candidate.fullName,
      email: candidate.email,
      phone: candidate.phone,
      headline: candidate.headline,
      createdAt: candidate.createdAt.toISOString(),
      updatedAt: candidate.updatedAt.toISOString(),
    };
  }

  private serializeCandidateProfile(
    candidate: Candidate & { resumes: ResumeRecord[] },
  ): SerializedCandidateProfile {
    const serializedResumes = candidate.resumes.map((resume) => this.serializeResume(resume));
    const currentResume =
      serializedResumes.find((resume) => resume.isCurrent) ?? serializedResumes[0] ?? null;

    return {
      ...this.serializeCandidate(candidate),
      resumes: serializedResumes,
      currentResume,
    };
  }

  private serializeCandidateSearchResult(
    candidate: Candidate & { resumes: ResumeRecord[] },
    nameQuery: string | null,
    skillTerms: string[],
    semanticScore: number | null,
  ): SerializedCandidateSearchResult {
    const profile = this.serializeCandidateProfile(candidate);
    const searchableText = [
      profile.fullName,
      profile.headline ?? "",
      ...profile.resumes.map((resume) => resume.extractedText ?? ""),
      ...profile.resumes.flatMap((resume) => resume.parsedData?.skills ?? []),
    ]
      .join(" ")
      .toLowerCase();
    const matchedSkills = skillTerms.filter((skill) => searchableText.includes(skill.toLowerCase()));
    const matchedBy: Array<"name" | "skills" | "semantic"> = [];

    if (nameQuery && profile.fullName.toLowerCase().includes(nameQuery.toLowerCase())) {
      matchedBy.push("name");
    }

    if (matchedSkills.length > 0) {
      matchedBy.push("skills");
    }

    if (semanticScore !== null) {
      matchedBy.push("semantic");
    }

    return {
      ...profile,
      search: {
        matchedBy,
        semanticScore,
        matchedSkills,
      },
    };
  }

  private serializeResume(resume: ResumeRecord): SerializedResume {
    const mimeType = resume.mimeType ?? "application/octet-stream";
    const canPreview = mimeType === "application/pdf";
    const parseState = parseStoredResumeParseState(resume.parsedData);

    return {
      id: resume.id,
      candidateId: resume.candidateId,
      applicationId: resume.applicationId ?? null,
      fileName: resume.fileName,
      fileUrl: resume.fileUrl,
      previewUrl: canPreview ? resume.fileUrl.replace(/\/file$/, "/preview") : null,
      canPreview,
      storagePath: resume.storagePath ?? "",
      mimeType,
      fileSizeBytes: resume.fileSizeBytes ?? 0,
      version: resume.version ?? 1,
      isCurrent: resume.isCurrent ?? false,
      parseStatus: parseState.status,
      parseError: parseState.error,
      parseStartedAt: parseState.startedAt,
      parseCompletedAt: parseState.completedAt,
      extractedText: resume.extractedText,
      parsedData: parseStoredResumeData(resume.parsedData),
      createdAt: resume.createdAt.toISOString(),
    };
  }

  private async enqueueCandidateEmbeddingRefresh(candidate: Candidate) {
    try {
      await this.bullMqProducerService.enqueueEmbedding({
        entityId: candidate.id,
        entityType: "candidate",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.warn(
        `Unable to enqueue BullMQ candidate embedding refresh for ${candidate.id}: ${message}`,
      );
    }
  }

  private async computeSemanticScores(organizationId: string, query: string) {
    const normalizedQuery = this.embeddingContentService.buildCandidateContent({
      fullName: query,
      email: "search-query@local.invalid",
      phone: null,
      headline: query,
      extractedText: query,
      parsedData: null,
    });

    if (!normalizedQuery) {
      return new Map<string, number>();
    }

    const queryVector = await this.embeddingService.createEmbedding(normalizedQuery);
    await this.billingService.recordAiAction(organizationId, 1, {
      feature: "candidate-semantic-search",
    });
    const candidateVectors = await this.prisma.embeddingVector.findMany({
      where: {
        organizationId,
        entityType: EmbeddingEntityType.CANDIDATE,
      },
      select: {
        entityId: true,
        vector: true,
      },
    });

    return new Map(
      candidateVectors
        .map((record) => [record.entityId, this.normalizeCosineToScore(this.calculateCosineSimilarity(queryVector, record.vector))] as const)
        .filter((entry) => entry[1] >= 50),
    );
  }

  private calculateCosineSimilarity(left: number[], right: number[]) {
    if (left.length === 0 || right.length === 0 || left.length !== right.length) {
      return 0;
    }

    let dotProduct = 0;
    let leftMagnitude = 0;
    let rightMagnitude = 0;

    for (let index = 0; index < left.length; index += 1) {
      const leftValue = left[index] ?? 0;
      const rightValue = right[index] ?? 0;

      dotProduct += leftValue * rightValue;
      leftMagnitude += leftValue * leftValue;
      rightMagnitude += rightValue * rightValue;
    }

    const denominator = Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude);

    if (denominator === 0) {
      return 0;
    }

    return dotProduct / denominator;
  }

  private normalizeCosineToScore(cosineSimilarity: number) {
    const clampedSimilarity = Math.max(-1, Math.min(1, cosineSimilarity));

    return Number((((clampedSimilarity + 1) / 2) * 100).toFixed(2));
  }
}

function compareCandidateNames(left: string, right: string) {
  return left.localeCompare(right, undefined, { sensitivity: "base" });
}

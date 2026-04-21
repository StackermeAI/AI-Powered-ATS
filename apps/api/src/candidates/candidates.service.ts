import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type { ResumeParseResult } from "@ai-powered-ats/ai";
import type { Candidate } from "@ai-powered-ats/db";
import type { Prisma } from "@ai-powered-ats/db";

import { ActivityService } from "../activity/activity.service";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import { BullMqProducerService } from "../queue/bullmq-producer.service";
import { CreateCandidateDto } from "./dto/create-candidate.dto";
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

  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
    private readonly bullMqProducerService: BullMqProducerService,
  ) {}

  async createCandidate(currentUser: AuthenticatedUser, createCandidateDto: CreateCandidateDto) {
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

  async listCandidates(currentUser: AuthenticatedUser) {
    const candidates = await this.prisma.candidate.findMany({
      where: {
        organizationId: currentUser.organizationId,
      },
      orderBy: [
        { createdAt: "desc" },
        { fullName: "asc" },
      ],
    });

    return candidates.map((candidate) => this.serializeCandidate(candidate));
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
}

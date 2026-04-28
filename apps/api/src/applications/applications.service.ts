import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type { CandidateScoreResult, InterviewPlan, ResumeParseResult } from "@ai-powered-ats/ai";
import {
  ApplicationStatus,
  JobStatus,
  Prisma,
  type Application,
  type Candidate,
} from "@ai-powered-ats/db";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { SemanticMatchingService } from "../modules/ai/semantic-matching.service";
import { EmailService } from "../email/email.service";
import { PrismaService } from "../prisma/prisma.service";
import { BullMqProducerService } from "../queue/bullmq-producer.service";
import {
  parseStoredResumeData,
  parseStoredResumeParseState,
  type ResumeParseStatus,
} from "../uploads/resume-parsed-data";
import { parseStoredInterviewKit } from "./application-interview-kit";
import { ApplicationInterviewKitService } from "./application-interview-kit.service";
import { ApplicationScoringService } from "./application-scoring.service";
import { ApplicationSummaryService } from "./application-summary.service";
import {
  canTransitionApplicationStage,
  DEFAULT_APPLICATION_PIPELINE,
  getAllowedApplicationStageTransitions,
  TERMINAL_APPLICATION_STATUSES,
} from "./application-stage.constants";
import { ActivityService } from "../activity/activity.service";
import { ApplyToJobDto } from "./dto/apply-to-job.dto";
import { ListApplicationsDto } from "./dto/list-applications.dto";
import { PublicApplyDto } from "./dto/public-apply.dto";
import { UpdateApplicationReviewDto } from "./dto/update-application-review.dto";
import { UpdateApplicationStageDto } from "./dto/update-application-stage.dto";

export type SerializedApplication = {
  id: string;
  jobId: string;
  candidateId: string;
  status: ApplicationStatus;
  recruiterRating: number | null;
  recruiterEvaluationNotes: string | null;
  score: number | null;
  semanticScore: number | null;
  hybridScore: number | null;
  scoreRecommendation: string | null;
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  gaps: string[];
  recommendationSummary: string | null;
  recruiterSummary: string | null;
  interviewKit: InterviewPlan | null;
  source: string | null;
  appliedAt: string;
  updatedAt: string;
};

export type SerializedApplicationDetail = SerializedApplication & {
  candidate: {
    id: string;
    organizationId: string;
    fullName: string;
    email: string;
    phone: string | null;
    headline: string | null;
    resumes: Array<{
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
    }>;
    currentResume: {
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
    } | null;
    createdAt: string;
    updatedAt: string;
  };
  job: {
    id: string;
    organizationId: string;
    title: string;
    slug: string;
    department: string | null;
    location: string | null;
    employmentType: string | null;
    experienceLevel: string | null;
    description: string;
    requiredSkills: string[];
    preferredSkills: string[];
    status: string;
    createdAt: string;
    updatedAt: string;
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
  storagePath?: string | null;
  fileSizeBytes?: number | null;
  version?: number | null;
  isCurrent?: boolean | null;
};

const applicationDetailInclude = Prisma.validator<Prisma.ApplicationInclude>()({
  candidate: {
    include: {
      resumes: {
        orderBy: [
          { isCurrent: "desc" },
          { version: "desc" },
          { createdAt: "desc" },
        ],
      },
    },
  },
  job: true,
});

type ApplicationDetailRecord = Prisma.ApplicationGetPayload<{
  include: typeof applicationDetailInclude;
}>;

type ApplicationRanking = "updated" | "semantic" | "hybrid";

@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly applicationScoringService: ApplicationScoringService,
    private readonly applicationSummaryService: ApplicationSummaryService,
    private readonly applicationInterviewKitService: ApplicationInterviewKitService,
    private readonly semanticMatchingService: SemanticMatchingService,
    private readonly activityService: ActivityService,
    private readonly emailService: EmailService,
    private readonly bullMqProducerService: BullMqProducerService,
  ) { }

  getDefaultPipeline() {
    return DEFAULT_APPLICATION_PIPELINE;
  }

  async applyToJob(currentUser: AuthenticatedUser, applyToJobDto: ApplyToJobDto) {
    const input = this.validateApplyToJobInput(applyToJobDto);
    const [job, candidate] = await Promise.all([
      this.findOrganizationJobOrFail(input.jobId, currentUser.organizationId),
      this.findOrganizationCandidateOrFail(input.candidateId, currentUser.organizationId),
    ]);
    const existingApplication = await this.prisma.application.findFirst({
      where: {
        jobId: job.id,
        candidateId: candidate.id,
      },
    });

    if (existingApplication) {
      throw new ConflictException("This candidate is already linked to that job");
    }

    const application = await this.prisma.$transaction(async (tx) => {
      const nextApplication = await tx.application.create({
        data: {
          jobId: job.id,
          candidateId: candidate.id,
          source: input.source,
          score: input.score,
          status: ApplicationStatus.APPLIED,
        },
        include: applicationDetailInclude,
      });

      await this.activityService.logApplicationStageChanged(
        {
          organizationId: currentUser.organizationId,
          actorId: currentUser.id,
          candidateId: candidate.id,
          applicationId: nextApplication.id,
          candidateName: candidate.fullName,
          jobTitle: job.title,
          fromStatus: ApplicationStatus.APPLIED,
          toStatus: ApplicationStatus.APPLIED,
        },
        tx,
      );

      return nextApplication;
    });
    await this.enqueuePublicApplicationConfirmation(application);
    await this.enqueueRecruiterApplicationNotification(application);

    return this.serializeApplicationDetail(application);
  }

  async applyToPublishedJob(publicApplyDto: PublicApplyDto) {
    const input = this.validatePublicApplyInput(publicApplyDto);
    const job = await this.prisma.job.findFirst({
      where: {
        id: input.jobId,
        status: JobStatus.PUBLISHED,
      },
    });

    if (!job) {
      throw new NotFoundException("Published job not found");
    }

    const existingCandidate = await this.prisma.candidate.findFirst({
      where: {
        organizationId: job.organizationId,
        email: input.email,
      },
    });

    const candidate =
      existingCandidate ??
      (await this.prisma.candidate.create({
        data: {
          organizationId: job.organizationId,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          headline: input.headline,
        },
      }));

    if (!existingCandidate) {
      await this.enqueueCandidateEmbeddingRefresh(candidate);
    }

    const existingApplication = await this.prisma.application.findFirst({
      where: {
        jobId: job.id,
        candidateId: candidate.id,
      },
    });

    if (existingApplication) {
      throw new ConflictException("You have already applied to this job");
    }

    const application = await this.prisma.$transaction(async (tx) => {
      const nextApplication = await tx.application.create({
        data: {
          jobId: job.id,
          candidateId: candidate.id,
          source: input.source ?? "Career site",
          status: ApplicationStatus.APPLIED,
        },
        include: applicationDetailInclude,
      });

      await this.activityService.logApplicationStageChanged(
        {
          organizationId: job.organizationId,
          actorId: null,
          candidateId: candidate.id,
          applicationId: nextApplication.id,
          candidateName: candidate.fullName,
          jobTitle: job.title,
          fromStatus: ApplicationStatus.APPLIED,
          toStatus: ApplicationStatus.APPLIED,
        },
        tx,
      );

      return nextApplication;
    });

    return this.serializeApplicationDetail(application);
  }

  async listApplications(currentUser: AuthenticatedUser, listApplicationsDto: ListApplicationsDto) {
    const filters = this.validateListFilters(listApplicationsDto);
    const applications = await this.prisma.application.findMany({
      where: {
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.jobId ? { jobId: filters.jobId } : {}),
        ...(filters.candidateId ? { candidateId: filters.candidateId } : {}),
        candidate: {
          organizationId: currentUser.organizationId,
        },
        job: {
          organizationId: currentUser.organizationId,
        },
      },
      include: applicationDetailInclude,
      orderBy: [
        { appliedAt: "desc" },
        { updatedAt: "desc" },
      ],
    });

    const rankedApplications = this.sortApplicationsForRanking(applications, filters.ranking);

    return rankedApplications.map((application) => this.serializeApplicationDetail(application));
  }

  async getApplicationById(id: string, currentUser: AuthenticatedUser) {
    const application = await this.prisma.application.findFirst({
      where: {
        id,
        candidate: {
          organizationId: currentUser.organizationId,
        },
        job: {
          organizationId: currentUser.organizationId,
        },
      },
      include: applicationDetailInclude,
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return this.serializeApplicationDetail(application);
  }

  async scoreApplication(id: string, currentUser: AuthenticatedUser) {
    const application = await this.findOrganizationApplicationOrFail(id, currentUser.organizationId);
    this.getParsedApplicationResume(application, "AI scoring");

    try {
      await this.bullMqProducerService.enqueueApplicationScore({
        applicationId: application.id,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";

      throw new InternalServerErrorException(
        `Unable to queue AI scoring right now: ${message}`,
      );
    }

    return this.serializeApplicationDetail(application);
  }

  async generateSummary(id: string, currentUser: AuthenticatedUser) {
    const application = await this.findOrganizationApplicationOrFail(id, currentUser.organizationId);
    const parsedResume = this.getParsedApplicationResume(application);
    const parsedJob = this.buildParsedJobForAi(application.job);
    const scoreResult =
      this.buildStoredCandidateScoreResult(application)
      ?? (await this.applicationScoringService.scoreApplication({
        parsedJob,
        parsedResume,
      }));
    const recruiterSummary = await this.applicationSummaryService.generateSummary({
      parsedJob,
      parsedResume,
      scoreResult,
    });
    const semanticMatch = await this.semanticMatchingService.matchCandidateToJob({
      candidateId: application.candidateId,
      jobId: application.jobId,
      organizationId: application.candidate.organizationId,
      aiScore: scoreResult.overallScore,
    });

    const updatedApplication = await this.prisma.application.update({
      where: { id: application.id },
      data: {
        ...(application.score === null ? this.buildApplicationScoreUpdate(scoreResult) : {}),
        semanticScore: semanticMatch.semanticScore,
        hybridScore: semanticMatch.hybridScore,
        recruiterSummary: recruiterSummary.recruiterSummary,
      },
      include: applicationDetailInclude,
    });

    return this.serializeApplicationDetail(updatedApplication);
  }

  async generateInterviewKit(id: string, currentUser: AuthenticatedUser) {
    const application = await this.findOrganizationApplicationOrFail(id, currentUser.organizationId);
    const parsedResume = this.getParsedApplicationResume(application, "interview kit");
    const parsedJob = this.buildParsedJobForAi(application.job);
    const interviewKit = await this.applicationInterviewKitService.generateInterviewKit({
      parsedJob,
      parsedResume,
    });

    const updatedApplication = await this.prisma.application.update({
      where: { id: application.id },
      data: {
        interviewKit,
      },
      include: applicationDetailInclude,
    });

    return this.serializeApplicationDetail(updatedApplication);
  }

  async matchApplication(id: string, currentUser: AuthenticatedUser) {
    const application = await this.findOrganizationApplicationOrFail(id, currentUser.organizationId);
    const semanticMatch = await this.semanticMatchingService.matchCandidateToJob({
      candidateId: application.candidateId,
      jobId: application.jobId,
      organizationId: application.candidate.organizationId,
      aiScore: application.score,
    });

    const updatedApplication = await this.prisma.application.update({
      where: { id: application.id },
      data: {
        semanticScore: semanticMatch.semanticScore,
        hybridScore: semanticMatch.hybridScore,
      },
      include: applicationDetailInclude,
    });

    return this.serializeApplicationDetail(updatedApplication);
  }

  async updateStage(
    id: string,
    currentUser: AuthenticatedUser,
    updateApplicationStageDto: UpdateApplicationStageDto,
  ) {
    const nextStatus = this.normalizeStatus(updateApplicationStageDto?.status);
    const application = await this.prisma.application.findFirst({
      where: {
        id,
        candidate: {
          organizationId: currentUser.organizationId,
        },
        job: {
          organizationId: currentUser.organizationId,
        },
      },
      include: applicationDetailInclude,
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    if (application.status === nextStatus) {
      return this.serializeApplicationDetail(application);
    }

    if (this.isTerminalStatus(application.status)) {
      throw new BadRequestException(
        "Applications in HIRED or REJECTED state cannot move to another stage",
      );
    }

    if (!canTransitionApplicationStage(application.status, nextStatus)) {
      throw new BadRequestException(
        this.buildInvalidStageTransitionMessage(application.status, nextStatus),
      );
    }

    const updatedApplication = await this.prisma.$transaction(async (tx) => {
      const nextApplication = await tx.application.update({
        where: { id: application.id },
        data: {
          status: nextStatus,
        },
        include: applicationDetailInclude,
      });

      await this.activityService.logApplicationStageChanged(
        {
          organizationId: currentUser.organizationId,
          actorId: currentUser.id,
          candidateId: application.candidateId,
          applicationId: application.id,
          candidateName: application.candidate.fullName,
          jobTitle: application.job.title,
          fromStatus: application.status,
          toStatus: nextStatus,
        },
        tx,
      );

      return nextApplication;
    });
    await this.enqueueApplicationStageUpdatedEmail(application, updatedApplication);

    return this.serializeApplicationDetail(updatedApplication);
  }

  async updateReview(
    id: string,
    currentUser: AuthenticatedUser,
    updateApplicationReviewDto: UpdateApplicationReviewDto,
  ) {
    const reviewInput = this.validateReviewInput(updateApplicationReviewDto);
    const application = await this.prisma.application.findFirst({
      where: {
        id,
        candidate: {
          organizationId: currentUser.organizationId,
        },
        job: {
          organizationId: currentUser.organizationId,
        },
      },
      include: applicationDetailInclude,
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    const nextRecruiterRating =
      reviewInput.recruiterRating === undefined
        ? application.recruiterRating
        : reviewInput.recruiterRating;
    const nextRecruiterEvaluationNotes =
      reviewInput.recruiterEvaluationNotes === undefined
        ? application.recruiterEvaluationNotes
        : reviewInput.recruiterEvaluationNotes;

    if (
      application.recruiterRating === nextRecruiterRating
      && application.recruiterEvaluationNotes === nextRecruiterEvaluationNotes
    ) {
      return this.serializeApplicationDetail(application);
    }

    const updatedApplication = await this.prisma.$transaction(async (tx) => {
      const nextApplication = await tx.application.update({
        where: { id: application.id },
        data: {
          recruiterRating: nextRecruiterRating,
          recruiterEvaluationNotes: nextRecruiterEvaluationNotes,
        },
        include: applicationDetailInclude,
      });

      await this.activityService.logApplicationReviewUpdated(
        {
          organizationId: currentUser.organizationId,
          actorId: currentUser.id,
          candidateId: application.candidateId,
          applicationId: application.id,
          candidateName: application.candidate.fullName,
          jobTitle: application.job.title,
          recruiterRating: nextRecruiterRating,
          hasEvaluationNotes: Boolean(nextRecruiterEvaluationNotes),
        },
        tx,
      );

      return nextApplication;
    });

    return this.serializeApplicationDetail(updatedApplication);
  }

  private async findOrganizationJobOrFail(id: string, organizationId: string) {
    const job = await this.prisma.job.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!job) {
      throw new NotFoundException("Job not found");
    }

    return job;
  }

  private async findOrganizationCandidateOrFail(id: string, organizationId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!candidate) {
      throw new NotFoundException("Candidate not found");
    }

    return candidate;
  }

  private validateApplyToJobInput(applyToJobDto: ApplyToJobDto) {
    return {
      jobId: this.requireString(applyToJobDto?.jobId, "jobId", 1),
      candidateId: this.requireString(applyToJobDto?.candidateId, "candidateId", 1),
      source: this.normalizeOptionalString(applyToJobDto?.source, "source", 2),
      score: this.normalizeOptionalScore(applyToJobDto?.score),
    };
  }

  private validatePublicApplyInput(publicApplyDto: PublicApplyDto) {
    return {
      jobId: this.requireString(publicApplyDto?.jobId, "jobId", 1),
      fullName: this.requireString(publicApplyDto?.fullName, "fullName", 2),
      email: this.normalizeEmail(publicApplyDto?.email),
      phone: this.normalizeOptionalString(publicApplyDto?.phone, "phone", 5),
      headline: this.normalizeOptionalString(publicApplyDto?.headline, "headline", 2),
      source: this.normalizeOptionalString(publicApplyDto?.source, "source", 2),
    };
  }

  private validateListFilters(listApplicationsDto: ListApplicationsDto) {
    return {
      status: this.normalizeOptionalStatus(listApplicationsDto?.status),
      jobId: this.normalizeOptionalId(listApplicationsDto?.jobId, "jobId"),
      candidateId: this.normalizeOptionalId(listApplicationsDto?.candidateId, "candidateId"),
      ranking: this.normalizeApplicationRanking(listApplicationsDto?.ranking),
    };
  }

  private validateReviewInput(updateApplicationReviewDto: UpdateApplicationReviewDto) {
    const recruiterRating = this.normalizeOptionalRecruiterRating(
      updateApplicationReviewDto?.recruiterRating,
    );
    const recruiterEvaluationNotes = this.normalizeOptionalString(
      updateApplicationReviewDto?.recruiterEvaluationNotes,
      "recruiterEvaluationNotes",
      3,
    );

    if (recruiterRating === undefined && recruiterEvaluationNotes === undefined) {
      throw new BadRequestException(
        "recruiterRating or recruiterEvaluationNotes must be provided",
      );
    }

    return {
      recruiterRating,
      recruiterEvaluationNotes,
    };
  }

  private normalizeStatus(value: unknown) {
    if (typeof value !== "string") {
      throw new BadRequestException("status is required");
    }

    if (!Object.values(ApplicationStatus).includes(value as ApplicationStatus)) {
      throw new BadRequestException("status must be a valid application stage");
    }

    return value as ApplicationStatus;
  }

  private normalizeOptionalStatus(value: unknown) {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }

    return this.normalizeStatus(value);
  }

  private normalizeOptionalId(value: unknown, fieldName: string) {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }

    return this.requireString(value, fieldName, 1);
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

  private normalizeOptionalScore(value: unknown) {
    if (value === undefined) {
      return undefined;
    }

    if (value === null) {
      return null;
    }

    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new BadRequestException("score must be a number");
    }

    return value;
  }

  private normalizeOptionalRecruiterRating(value: unknown) {
    if (value === undefined) {
      return undefined;
    }

    if (value === null) {
      return null;
    }

    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
      throw new BadRequestException("recruiterRating must be an integer between 1 and 5");
    }

    return value;
  }

  private normalizeApplicationRanking(value: unknown): ApplicationRanking {
    if (value === undefined || value === null || value === "") {
      return "updated";
    }

    if (value !== "updated" && value !== "semantic" && value !== "hybrid") {
      throw new BadRequestException("ranking must be one of: updated, semantic, hybrid");
    }

    return value;
  }

  private normalizeEmail(value: unknown) {
    const email = this.requireString(value, "email", 5).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("email must be a valid email address");
    }

    return email;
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

  private isTerminalStatus(status: ApplicationStatus) {
    return TERMINAL_APPLICATION_STATUSES.includes(
      status as (typeof TERMINAL_APPLICATION_STATUSES)[number],
    );
  }

  private buildInvalidStageTransitionMessage(
    currentStatus: ApplicationStatus,
    nextStatus: ApplicationStatus,
  ) {
    const allowedTransitions = getAllowedApplicationStageTransitions(currentStatus);
    const allowedLabels = allowedTransitions.map((status) => status.toLowerCase()).join(", ");

    if (allowedTransitions.length === 0) {
      return `${currentStatus.toLowerCase()} is a terminal stage and cannot move to ${nextStatus.toLowerCase()}.`;
    }

    return `Applications in ${currentStatus.toLowerCase()} can only move to: ${allowedLabels}.`;
  }

  private serializeApplication(application: Application): SerializedApplication {
    return {
      id: application.id,
      jobId: application.jobId,
      candidateId: application.candidateId,
      status: application.status,
      recruiterRating: application.recruiterRating,
      recruiterEvaluationNotes: application.recruiterEvaluationNotes,
      score: application.score,
      semanticScore: application.semanticScore,
      hybridScore: application.hybridScore,
      scoreRecommendation: application.scoreRecommendation,
      matchedSkills: application.matchedSkills,
      missingSkills: application.missingSkills,
      strengths: application.strengths,
      gaps: application.gaps,
      recommendationSummary: application.recommendationSummary,
      recruiterSummary: application.recruiterSummary,
      interviewKit: parseStoredInterviewKit(application.interviewKit),
      source: application.source,
      appliedAt: application.appliedAt.toISOString(),
      updatedAt: application.updatedAt.toISOString(),
    };
  }

  private serializeApplicationDetail(
    application: ApplicationDetailRecord,
  ): SerializedApplicationDetail {
    const serializedResumes = application.candidate.resumes.map((resume) => this.serializeResume(resume));
    const currentResume =
      serializedResumes.find((resume) => resume.isCurrent) ?? serializedResumes[0] ?? null;

    return {
      ...this.serializeApplication(application),
      candidate: {
        id: application.candidate.id,
        organizationId: application.candidate.organizationId,
        fullName: application.candidate.fullName,
        email: application.candidate.email,
        phone: application.candidate.phone,
        headline: application.candidate.headline,
        resumes: serializedResumes,
        currentResume,
        createdAt: application.candidate.createdAt.toISOString(),
        updatedAt: application.candidate.updatedAt.toISOString(),
      },
      job: {
        id: application.job.id,
        organizationId: application.job.organizationId,
        title: application.job.title,
        slug: application.job.slug,
        department: application.job.department,
        location: application.job.location,
        employmentType: application.job.employmentType,
        experienceLevel: application.job.experienceLevel,
        description: application.job.description,
        requiredSkills: application.job.requiredSkills,
        preferredSkills: application.job.preferredSkills,
        status: application.job.status,
        createdAt: application.job.createdAt.toISOString(),
        updatedAt: application.job.updatedAt.toISOString(),
      },
    };
  }

  private serializeResume(resume: ResumeRecord) {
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

  private buildApplicationScoreUpdate(scoreResult: CandidateScoreResult) {
    return {
      score: scoreResult.overallScore,
      scoreRecommendation: scoreResult.recommendation,
      matchedSkills: scoreResult.matchedSkills,
      missingSkills: scoreResult.missingSkills,
      strengths: scoreResult.strengths,
      gaps: scoreResult.gaps,
      recommendationSummary: scoreResult.recommendationSummary,
    };
  }

  private sortApplicationsForRanking(
    applications: ApplicationDetailRecord[],
    ranking: ApplicationRanking,
  ) {
    if (ranking === "updated") {
      return applications;
    }

    const scoreField = ranking === "semantic" ? "semanticScore" : "hybridScore";

    return [...applications].sort((left, right) => {
      const leftScore = left[scoreField] ?? Number.NEGATIVE_INFINITY;
      const rightScore = right[scoreField] ?? Number.NEGATIVE_INFINITY;

      if (rightScore !== leftScore) {
        return rightScore - leftScore;
      }

      return right.updatedAt.getTime() - left.updatedAt.getTime();
    });
  }

  private async findOrganizationApplicationOrFail(id: string, organizationId: string) {
    const application = await this.prisma.application.findFirst({
      where: {
        id,
        candidate: {
          organizationId,
        },
        job: {
          organizationId,
        },
      },
      include: applicationDetailInclude,
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return application;
  }

  private getParsedApplicationResume(
    application: ApplicationDetailRecord,
    purpose = "AI summary",
  ) {
    const currentResume = application.candidate.resumes.find((resume) => resume.isCurrent)
      ?? application.candidate.resumes[0]
      ?? null;

    if (!currentResume) {
      throw new BadRequestException(`An ${purpose} requires a resume.`);
    }

    const parsedResume = parseStoredResumeData(currentResume.parsedData);

    if (!parsedResume) {
      throw new BadRequestException("The current resume has not been parsed yet.");
    }

    return parsedResume;
  }

  private buildParsedJobForAi(job: ApplicationDetailRecord["job"]) {
    return {
      title: job.title,
      department: job.department,
      location: job.location,
      employmentType: job.employmentType,
      experienceLevel: job.experienceLevel,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      description: job.description,
    };
  }

  private buildStoredCandidateScoreResult(application: Application): CandidateScoreResult | null {
    if (
      application.score === null
      || !application.scoreRecommendation
      || !application.recommendationSummary
    ) {
      return null;
    }

    return {
      overallScore: application.score,
      recommendation: application.scoreRecommendation as CandidateScoreResult["recommendation"],
      matchedSkills: application.matchedSkills,
      missingSkills: application.missingSkills,
      strengths: application.strengths,
      gaps: application.gaps,
      recommendationSummary: application.recommendationSummary,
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

  private async enqueuePublicApplicationConfirmation(application: ApplicationDetailRecord) {
    await this.emailService.sendPublicApplicationConfirmation({
      applicationId: application.id,
      candidateEmail: application.candidate.email,
      candidateName: application.candidate.fullName,
      jobTitle: application.job.title,
    });
  }

  private async enqueueRecruiterApplicationNotification(application: ApplicationDetailRecord) {
    const recipients = await this.prisma.user.findMany({
      where: {
        organizationId: application.job.organizationId,
        role: {
          in: ["ADMIN", "RECRUITER"],
        },
      },
      select: {
        email: true,
      },
    });
    const applicationUrl = `${this.getAppBaseUrl()}/dashboard/applications/${application.id}`;

    await Promise.all(
      recipients.map((recipient) =>
        this.emailService.sendRecruiterApplicationNotification({
          applicationId: application.id,
          applicationUrl,
          candidateEmail: application.candidate.email,
          candidateName: application.candidate.fullName,
          jobTitle: application.job.title,
          recipientEmail: recipient.email,
          source: application.source,
        }),
      ),
    );
  }

  private async enqueueApplicationStageUpdatedEmail(
    previousApplication: ApplicationDetailRecord,
    nextApplication: ApplicationDetailRecord,
  ) {
    await this.emailService.sendApplicationStageUpdated({
      applicationId: nextApplication.id,
      candidateEmail: nextApplication.candidate.email,
      candidateName: nextApplication.candidate.fullName,
      currentStatus: nextApplication.status,
      jobTitle: nextApplication.job.title,
      previousStatus: previousApplication.status,
    });
  }

  private getAppBaseUrl() {
    return process.env.APP_BASE_URL?.trim() || process.env.WEB_ORIGIN?.trim() || "http://localhost:3000";
  }
}

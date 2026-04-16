import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ApplicationStatus, type Application, type Candidate, type Job } from "@ai-powered-ats/db";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import { DEFAULT_APPLICATION_PIPELINE, TERMINAL_APPLICATION_STATUSES } from "./application-stage.constants";
import { ApplyToJobDto } from "./dto/apply-to-job.dto";
import { ListApplicationsDto } from "./dto/list-applications.dto";
import { UpdateApplicationStageDto } from "./dto/update-application-stage.dto";

export type SerializedApplication = {
  id: string;
  jobId: string;
  candidateId: string;
  status: ApplicationStatus;
  score: number | null;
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
    description: string;
    status: string;
    createdAt: string;
    updatedAt: string;
  };
};

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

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

    const application = await this.prisma.application.create({
      data: {
        jobId: job.id,
        candidateId: candidate.id,
        source: input.source,
        score: input.score,
        status: ApplicationStatus.APPLIED,
      },
      include: {
        candidate: true,
        job: true,
      },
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
      include: {
        candidate: true,
        job: true,
      },
      orderBy: [
        { appliedAt: "desc" },
        { updatedAt: "desc" },
      ],
    });

    return applications.map((application) => this.serializeApplicationDetail(application));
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
      include: {
        candidate: true,
        job: true,
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return this.serializeApplicationDetail(application);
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
      include: {
        candidate: true,
        job: true,
      },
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

    const updatedApplication = await this.prisma.application.update({
      where: { id: application.id },
      data: {
        status: nextStatus,
      },
      include: {
        candidate: true,
        job: true,
      },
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

  private validateListFilters(listApplicationsDto: ListApplicationsDto) {
    return {
      status: this.normalizeOptionalStatus(listApplicationsDto?.status),
      jobId: this.normalizeOptionalId(listApplicationsDto?.jobId, "jobId"),
      candidateId: this.normalizeOptionalId(listApplicationsDto?.candidateId, "candidateId"),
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

  private serializeApplication(application: Application): SerializedApplication {
    return {
      id: application.id,
      jobId: application.jobId,
      candidateId: application.candidateId,
      status: application.status,
      score: application.score,
      source: application.source,
      appliedAt: application.appliedAt.toISOString(),
      updatedAt: application.updatedAt.toISOString(),
    };
  }

  private serializeApplicationDetail(
    application: Application & { candidate: Candidate; job: Job },
  ): SerializedApplicationDetail {
    return {
      ...this.serializeApplication(application),
      candidate: {
        id: application.candidate.id,
        organizationId: application.candidate.organizationId,
        fullName: application.candidate.fullName,
        email: application.candidate.email,
        phone: application.candidate.phone,
        headline: application.candidate.headline,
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
        description: application.job.description,
        status: application.job.status,
        createdAt: application.job.createdAt.toISOString(),
        updatedAt: application.job.updatedAt.toISOString(),
      },
    };
  }
}

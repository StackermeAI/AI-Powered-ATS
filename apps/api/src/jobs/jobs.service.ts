import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { JobStatus, type Job, type Prisma } from "@ai-powered-ats/db";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { ActivityService } from "../activity/activity.service";
import { BillingService } from "../billing/billing.service";
import { BullMqProducerService } from "../queue/bullmq-producer.service";
import { PrismaService } from "../prisma/prisma.service";
import { slugify } from "../utils/slugify";
import { CreateJobDto } from "./dto/create-job.dto";
import { JobParserService } from "./job-parser.service";
import { ListJobsDto } from "./dto/list-jobs.dto";
import { UpdateJobDto } from "./dto/update-job.dto";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN" | "TEMPORARY";

export type SerializedJob = {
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
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
};

const EMPLOYMENT_TYPES: EmploymentType[] = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "TEMPORARY",
];

const RESERVED_JOB_SLUGS = new Set([
  "apply",
  "create",
  "edit",
  "new",
  "preview",
  "public",
  "settings",
]);

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
    private readonly jobParserService: JobParserService,
    private readonly bullMqProducerService: BullMqProducerService,
    private readonly billingService: BillingService,
  ) {}

  async createJob(currentUser: AuthenticatedUser, createJobDto: CreateJobDto) {
    await this.billingService.assertWithinLimit(currentUser.organizationId, "jobs");
    const input = await this.validateCreateJobInput(createJobDto, currentUser.organizationId);
    const parsedJob = await this.jobParserService.parseJobDescription(input.description);
    const job = await this.prisma.job.create({
      data: {
        organizationId: currentUser.organizationId,
        title: input.title,
        slug: input.slug,
        department: input.department ?? parsedJob.department,
        location: input.location ?? parsedJob.location,
        employmentType: input.employmentType ?? this.coerceEmploymentType(parsedJob.employmentType),
        experienceLevel: parsedJob.experienceLevel,
        description: input.description,
        requiredSkills: this.normalizeSkills(parsedJob.requiredSkills),
        preferredSkills: this.normalizeSkills(parsedJob.preferredSkills),
        status: JobStatus.DRAFT,
      },
    });
    await this.enqueueJobEmbeddingRefresh(job);
    await this.activityService.logJobCreated({
      organizationId: currentUser.organizationId,
      actorId: currentUser.id,
      jobId: job.id,
      jobTitle: job.title,
      status: job.status,
    });

    return this.serializeJob(job);
  }

  async listJobs(currentUser: AuthenticatedUser, listJobsDto: ListJobsDto) {
    const status = this.normalizeOptionalStatus(listJobsDto?.status);
    const jobs = await this.prisma.job.findMany({
      where: {
        organizationId: currentUser.organizationId,
        ...(status ? { status } : {}),
      },
      orderBy: [
        { createdAt: "desc" },
        { title: "asc" },
      ],
    });

    return jobs.map((job) => this.serializeJob(job));
  }

  async listPublishedJobs() {
    const jobs = await this.prisma.job.findMany({
      where: {
        status: JobStatus.PUBLISHED,
      },
      orderBy: [
        { createdAt: "desc" },
        { title: "asc" },
      ],
    });

    return jobs.map((job) => this.serializeJob(job));
  }

  async getJobById(id: string, currentUser: AuthenticatedUser) {
    const job = await this.findOrganizationJobOrFail(id, currentUser.organizationId);

    return this.serializeJob(job);
  }

  async checkSlugAvailability(
    currentUser: AuthenticatedUser,
    value: unknown,
    excludeJobId?: string,
  ) {
    const slug = this.normalizeSlug(value);
    const isReserved = RESERVED_JOB_SLUGS.has(slug);
    const existingJob = isReserved
      ? null
      : await this.prisma.job.findFirst({
          where: {
            organizationId: currentUser.organizationId,
            slug,
            ...(excludeJobId ? { id: { not: excludeJobId } } : {}),
          },
        });

    return {
      available: !isReserved && !existingJob,
      reserved: isReserved,
      slug,
      suggestion: isReserved || existingJob
        ? await this.suggestAvailableSlug(currentUser.organizationId, slug, excludeJobId)
        : slug,
    };
  }

  async getJobReadiness(id: string, currentUser: AuthenticatedUser) {
    const job = await this.findOrganizationJobOrFail(id, currentUser.organizationId);

    return this.buildReadiness(job);
  }

  async getPublishedJobById(id: string) {
    const job = await this.prisma.job.findFirst({
      where: {
        id,
        status: JobStatus.PUBLISHED,
      },
    });

    if (!job) {
      throw new NotFoundException("Published job not found");
    }

    return this.serializeJob(job);
  }

  async updateJobById(id: string, currentUser: AuthenticatedUser, updateJobDto: UpdateJobDto) {
    const existingJob = await this.findOrganizationJobOrFail(id, currentUser.organizationId);
    const updateData = await this.validateUpdateJobInput(
      updateJobDto,
      currentUser.organizationId,
      existingJob.id,
    );

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException("At least one job field must be provided");
    }

    if (updateData.description !== undefined) {
      const parsedJob = await this.jobParserService.parseJobDescription(updateData.description);

      updateData.requiredSkills = this.normalizeSkills(parsedJob.requiredSkills);
      updateData.preferredSkills = this.normalizeSkills(parsedJob.preferredSkills);
      updateData.experienceLevel = parsedJob.experienceLevel;

      if (updateData.department === undefined && !existingJob.department) {
        updateData.department = parsedJob.department;
      }

      if (updateData.location === undefined && !existingJob.location) {
        updateData.location = parsedJob.location;
      }

      if (updateData.employmentType === undefined && !existingJob.employmentType) {
        updateData.employmentType = this.coerceEmploymentType(parsedJob.employmentType);
      }
    }

    const updatedJob = await this.prisma.job.update({
      where: { id: existingJob.id },
      data: updateData,
    });
    await this.enqueueJobEmbeddingRefresh(updatedJob);
    await this.activityService.logJobUpdated({
      organizationId: currentUser.organizationId,
      actorId: currentUser.id,
      jobId: updatedJob.id,
      jobTitle: updatedJob.title,
      changedFields: Object.keys(updateData),
    });

    return this.serializeJob(updatedJob);
  }

  async publishJob(id: string, currentUser: AuthenticatedUser) {
    const job = await this.findOrganizationJobOrFail(id, currentUser.organizationId);

    if (job.status === JobStatus.PUBLISHED) {
      return this.serializeJob(job);
    }

    const readiness = this.buildReadiness(job);

    if (!readiness.isReady) {
      throw new BadRequestException(
        `Job is not ready to publish: ${readiness.items
          .filter((item) => !item.completed)
          .map((item) => item.label)
          .join(", ")}`,
      );
    }

    const updatedJob = await this.prisma.job.update({
      where: { id: job.id },
      data: { status: JobStatus.PUBLISHED },
    });
    await this.activityService.logJobStatusChanged({
      organizationId: currentUser.organizationId,
      actorId: currentUser.id,
      jobId: updatedJob.id,
      jobTitle: updatedJob.title,
      fromStatus: job.status,
      toStatus: updatedJob.status,
    });

    return this.serializeJob(updatedJob);
  }

  async unpublishJob(id: string, currentUser: AuthenticatedUser) {
    const job = await this.findOrganizationJobOrFail(id, currentUser.organizationId);

    if (job.status === JobStatus.DRAFT) {
      return this.serializeJob(job);
    }

    const updatedJob = await this.prisma.job.update({
      where: { id: job.id },
      data: { status: JobStatus.DRAFT },
    });
    await this.activityService.logJobStatusChanged({
      organizationId: currentUser.organizationId,
      actorId: currentUser.id,
      jobId: updatedJob.id,
      jobTitle: updatedJob.title,
      fromStatus: job.status,
      toStatus: updatedJob.status,
    });

    return this.serializeJob(updatedJob);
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

  private async validateCreateJobInput(createJobDto: CreateJobDto, organizationId: string) {
    const title = this.requireString(createJobDto?.title, "title", 2);
    const slug = await this.buildUniqueSlug(
      organizationId,
      createJobDto?.slug ? this.requireString(createJobDto.slug, "slug", 2) : title,
    );

    return {
      title,
      slug,
      department: this.normalizeOptionalString(createJobDto?.department, "department", 2),
      location: this.normalizeOptionalString(createJobDto?.location, "location", 2),
      employmentType: this.normalizeEmploymentType(createJobDto?.employmentType),
      description: this.requireString(createJobDto?.description, "description", 20),
    };
  }

  private async validateUpdateJobInput(
    updateJobDto: UpdateJobDto,
    organizationId: string,
    currentJobId: string,
  ) {
    const updateData: {
      title?: string;
      slug?: string;
      department?: string | null;
      location?: string | null;
      employmentType?: string | null;
      experienceLevel?: string | null;
      description?: string;
      requiredSkills?: string[];
      preferredSkills?: string[];
    } = {};

    if (updateJobDto.title !== undefined) {
      updateData.title = this.requireString(updateJobDto.title, "title", 2);
    }

    if (updateJobDto.slug !== undefined) {
      updateData.slug = await this.buildUniqueSlug(
        organizationId,
        this.requireString(updateJobDto.slug, "slug", 2),
        currentJobId,
      );
    }

    if (updateJobDto.department !== undefined) {
      updateData.department = this.normalizeOptionalString(updateJobDto.department, "department", 2);
    }

    if (updateJobDto.location !== undefined) {
      updateData.location = this.normalizeOptionalString(updateJobDto.location, "location", 2);
    }

    if (updateJobDto.employmentType !== undefined) {
      updateData.employmentType = this.normalizeEmploymentType(updateJobDto.employmentType);
    }

    if (updateJobDto.description !== undefined) {
      updateData.description = this.requireString(updateJobDto.description, "description", 20);
    }

    if (updateJobDto.title !== undefined && updateJobDto.slug === undefined) {
      updateData.slug = await this.buildUniqueSlug(organizationId, updateJobDto.title, currentJobId);
    }

    return updateData;
  }

  private async buildUniqueSlug(organizationId: string, value: string, excludeJobId?: string) {
    const baseSlug = slugify(value);

    if (!baseSlug || RESERVED_JOB_SLUGS.has(baseSlug)) {
      throw new BadRequestException("That job URL is reserved. Try a more specific slug.");
    }

    let candidate = baseSlug;
    let suffix = 2;

    while (true) {
      const existingJob = await this.prisma.job.findFirst({
        where: {
          organizationId,
          slug: candidate,
        },
      });

      if (!existingJob || existingJob.id === excludeJobId) {
        return candidate;
      }

      candidate = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
  }

  private normalizeOptionalStatus(value: unknown) {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }

    if (typeof value !== "string") {
      throw new BadRequestException("status must be a string");
    }

    if (!Object.values(JobStatus).includes(value as JobStatus)) {
      throw new BadRequestException("status must be a valid job status");
    }

    return value as JobStatus;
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

  private normalizeEmploymentType(value: unknown) {
    if (value === undefined) {
      return undefined;
    }

    if (value === null) {
      return null;
    }

    if (typeof value !== "string") {
      throw new BadRequestException("employmentType must be a string");
    }

    if (!EMPLOYMENT_TYPES.includes(value as EmploymentType)) {
      throw new BadRequestException("employmentType must be a valid employment type");
    }

    return value;
  }

  private coerceEmploymentType(value: string | null) {
    if (!value) {
      return null;
    }

    const normalized = value
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

    return EMPLOYMENT_TYPES.includes(normalized as EmploymentType)
      ? (normalized as EmploymentType)
      : null;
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

  private serializeJob(job: Job): SerializedJob {
    return {
      id: job.id,
      organizationId: job.organizationId,
      title: job.title,
      slug: job.slug,
      department: job.department,
      location: job.location,
      employmentType: job.employmentType,
      experienceLevel: job.experienceLevel,
      description: job.description,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      status: job.status,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    };
  }

  private buildReadiness(job: Job) {
    const items = [
      {
        id: "title",
        label: "Add a clear job title",
        completed: job.title.trim().length >= 2,
      },
      {
        id: "department",
        label: "Set the department or team",
        completed: Boolean(job.department?.trim()),
      },
      {
        id: "location",
        label: "Set the location or remote policy",
        completed: Boolean(job.location?.trim()),
      },
      {
        id: "employment-type",
        label: "Choose an employment type",
        completed: Boolean(job.employmentType),
      },
      {
        id: "description",
        label: "Write at least 120 characters of role detail",
        completed: job.description.trim().length >= 120,
      },
      {
        id: "skills",
        label: "Include required skills for matching",
        completed: job.requiredSkills.length > 0,
      },
    ];

    return {
      isReady: items.every((item) => item.completed),
      items,
    };
  }

  private normalizeSkills(skills: string[]) {
    const seen = new Set<string>();

    return skills
      .map((skill) =>
        skill
          .trim()
          .replace(/[_-]+/g, " ")
          .replace(/\s+/g, " "),
      )
      .filter(Boolean)
      .map((skill) =>
        skill
          .split(" ")
          .map((part) => {
            const lower = part.toLowerCase();
            const aliases: Record<string, string> = {
              aws: "AWS",
              css: "CSS",
              html: "HTML",
              javascript: "JavaScript",
              nodejs: "Node.js",
              reactjs: "React",
              springboot: "Spring Boot",
              sql: "SQL",
              typescript: "TypeScript",
            };

            return aliases[lower] ?? part.charAt(0).toUpperCase() + part.slice(1);
          })
          .join(" "),
      )
      .filter((skill) => {
        const key = skill.toLowerCase();

        if (seen.has(key)) {
          return false;
        }

        seen.add(key);
        return true;
      });
  }

  private normalizeSlug(value: unknown) {
    const slug = slugify(this.requireString(value, "slug", 2));

    if (slug.length < 2) {
      throw new BadRequestException("slug must be at least 2 characters long");
    }

    return slug;
  }

  private async suggestAvailableSlug(organizationId: string, baseSlug: string, excludeJobId?: string) {
    let suffix = 2;

    while (suffix < 100) {
      const candidate = `${baseSlug}-${suffix}`;

      if (!RESERVED_JOB_SLUGS.has(candidate)) {
        const existingJob = await this.prisma.job.findFirst({
          where: {
            organizationId,
            slug: candidate,
            ...(excludeJobId ? { id: { not: excludeJobId } } : {}),
          },
        });

        if (!existingJob) {
          return candidate;
        }
      }

      suffix += 1;
    }

    return `${baseSlug}-${Date.now().toString(36)}`;
  }

  private async enqueueJobEmbeddingRefresh(job: Job) {
    try {
      await this.bullMqProducerService.enqueueEmbedding({
        entityId: job.id,
        entityType: "job",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.warn(`Unable to enqueue BullMQ job embedding refresh for ${job.id}: ${message}`);
    }
  }
}

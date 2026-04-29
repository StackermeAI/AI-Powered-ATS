import { randomUUID } from "node:crypto";
import * as path from "node:path";
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from "@nestjs/common";
import type { ResumeParseResult } from "@ai-powered-ats/ai";
import { JobStatus } from "@ai-powered-ats/db";
import type { Prisma } from "@ai-powered-ats/db";
import type { StreamableFile } from "@nestjs/common";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { BillingService } from "../billing/billing.service";
import { PrismaService } from "../prisma/prisma.service";
import { BullMqProducerService } from "../queue/bullmq-producer.service";
import { CreateSignedResumeUploadDto } from "./dto/create-signed-resume-upload.dto";
import {
  createStoredResumeParseState,
  parseStoredResumeData,
  parseStoredResumeParseState,
  type ResumeParseStatus,
} from "./resume-parsed-data";
import {
  ACCEPTED_RESUME_EXTENSIONS,
  ACCEPTED_RESUME_MIME_TYPES,
  getResumeUploadMaxFileSizeBytes,
  getResumeUploadRules,
} from "./uploads.constants";
import {
  type SignedUploadTarget,
  UploadsStorageService,
} from "./uploads-storage.service";

type UploadedResumeFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
};

export type SerializedUploadedResume = {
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

export type SignedResumeUploadPlan = SerializedUploadedResume & {
  completeUrl: string;
  expiresAt: string;
  uploadHeaders: Record<string, string>;
  uploadMethod: "PUT";
  uploadUrl: string;
};

export type ResumeDownload =
  | {
    kind: "stream";
    file: StreamableFile;
    fileName: string;
    inline: boolean;
    mimeType: string;
  }
  | {
    kind: "redirect";
    url: string;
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

type ResumeDownloadRecord = {
  id: string;
  candidateId: string;
  fileName: string;
  extractedText: string | null;
  createdAt: Date;
  storagePath?: string | null;
  mimeType?: string | null;
  parsedData?: Prisma.JsonValue | null;
  candidate: {
    organizationId: string;
  };
};

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsStorageService: UploadsStorageService,
    private readonly bullMqProducerService: BullMqProducerService,
    private readonly billingService: BillingService,
  ) { }

  getResumeUploadRules() {
    return getResumeUploadRules();
  }

  async uploadCandidateResume(
    currentUser: AuthenticatedUser,
    candidateId: string,
    uploadResumeInput: { applicationId?: string | null } | undefined,
    file: UploadedResumeFile | undefined,
  ) {
    const candidate = await this.findOrganizationCandidateOrFail(candidateId, currentUser.organizationId);
    const validatedFile = this.validateResumeFile(file);
    await this.billingService.assertWithinLimit(
      currentUser.organizationId,
      "storageBytes",
      validatedFile.size,
    );
    const applicationId = await this.validateApplicationLink(
      currentUser.organizationId,
      candidate.id,
      uploadResumeInput?.applicationId,
    );

    return this.persistResumeUpload({
      applicationId,
      candidateId: candidate.id,
      candidateProfile: {
        fullName: candidate.fullName,
        email: candidate.email,
        phone: candidate.phone,
        headline: candidate.headline,
      },
      file: validatedFile,
      organizationId: candidate.organizationId,
    });
  }

  async createCandidateSignedUpload(
    currentUser: AuthenticatedUser,
    candidateId: string,
    createSignedResumeUploadDto: CreateSignedResumeUploadDto,
  ) {
    const candidate = await this.findOrganizationCandidateOrFail(candidateId, currentUser.organizationId);
    const metadata = this.validateSignedUploadMetadata(createSignedResumeUploadDto);
    await this.billingService.assertWithinLimit(
      currentUser.organizationId,
      "storageBytes",
      metadata.size,
    );
    const applicationId = await this.validateApplicationLink(
      currentUser.organizationId,
      candidate.id,
      createSignedResumeUploadDto?.applicationId,
    );

    return this.createSignedResumeUploadPlan({
      applicationId,
      candidateId: candidate.id,
      file: metadata,
      organizationId: candidate.organizationId,
    });
  }

  async uploadApplicationResume(
    currentUser: AuthenticatedUser,
    applicationId: string,
    file: UploadedResumeFile | undefined,
  ) {
    const application = await this.findOrganizationApplicationOrFail(
      applicationId,
      currentUser.organizationId,
    );
    const validatedFile = this.validateResumeFile(file);
    await this.billingService.assertWithinLimit(
      currentUser.organizationId,
      "storageBytes",
      validatedFile.size,
    );

    return this.persistResumeUpload({
      applicationId: application.id,
      candidateId: application.candidateId,
      candidateProfile: {
        fullName: application.candidate.fullName,
        email: application.candidate.email,
        phone: application.candidate.phone,
        headline: application.candidate.headline,
      },
      file: validatedFile,
      organizationId: application.candidate.organizationId,
    });
  }

  async createApplicationSignedUpload(
    currentUser: AuthenticatedUser,
    applicationId: string,
    createSignedResumeUploadDto: CreateSignedResumeUploadDto,
  ) {
    const application = await this.findOrganizationApplicationOrFail(
      applicationId,
      currentUser.organizationId,
    );
    const metadata = this.validateSignedUploadMetadata(createSignedResumeUploadDto);
    await this.billingService.assertWithinLimit(
      currentUser.organizationId,
      "storageBytes",
      metadata.size,
    );

    return this.createSignedResumeUploadPlan({
      applicationId: application.id,
      candidateId: application.candidateId,
      file: metadata,
      isPublic: true,
      organizationId: application.candidate.organizationId,
    });
  }

  async uploadPublicApplicationResume(applicationId: string, file: UploadedResumeFile | undefined) {
    const application = await this.findPublishedApplicationOrFail(applicationId);
    const validatedFile = this.validateResumeFile(file);
    await this.billingService.assertWithinLimit(
      application.candidate.organizationId,
      "storageBytes",
      validatedFile.size,
    );

    return this.persistResumeUpload({
      applicationId: application.id,
      candidateId: application.candidateId,
      candidateProfile: {
        fullName: application.candidate.fullName,
        email: application.candidate.email,
        phone: application.candidate.phone,
        headline: application.candidate.headline,
      },
      file: validatedFile,
      organizationId: application.candidate.organizationId,
    });
  }

  async createPublicApplicationSignedUpload(
    applicationId: string,
    createSignedResumeUploadDto: CreateSignedResumeUploadDto,
  ) {
    const application = await this.findPublishedApplicationOrFail(applicationId);
    const metadata = this.validateSignedUploadMetadata(createSignedResumeUploadDto);
    await this.billingService.assertWithinLimit(
      application.candidate.organizationId,
      "storageBytes",
      metadata.size,
    );

    return this.createSignedResumeUploadPlan({
      applicationId: application.id,
      candidateId: application.candidateId,
      file: metadata,
      organizationId: application.candidate.organizationId,
    });
  }

  async downloadResumeFile(resumeId: string, currentUser: AuthenticatedUser) {
    return this.getResumeFileResponse(resumeId, currentUser, "attachment");
  }

  async previewResumeFile(resumeId: string, currentUser: AuthenticatedUser) {
    return this.getResumeFileResponse(resumeId, currentUser, "inline");
  }

  async completeSignedResumeUpload(resumeId: string, currentUser: AuthenticatedUser) {
    const resume = await this.findOrganizationPendingResumeOrFail(resumeId, currentUser.organizationId);

    return this.completePendingSignedUpload(resume);
  }

  async completePublicSignedResumeUpload(resumeId: string) {
    const resume = await this.findPublishedPendingResumeOrFail(resumeId);

    return this.completePendingSignedUpload(resume);
  }

  private async getResumeFileResponse(
    resumeId: string,
    currentUser: AuthenticatedUser,
    disposition: "attachment" | "inline",
  ) {
    const resume = (await this.prisma.resume.findFirst({
      where: {
        id: this.requireString(resumeId, "resumeId"),
        candidate: {
          organizationId: currentUser.organizationId,
        },
      },
      include: {
        candidate: true,
      },
    })) as ResumeDownloadRecord | null;

    if (!resume) {
      throw new NotFoundException("Resume not found");
    }

    const storagePath =
      resume.storagePath ||
      this.uploadsStorageService.buildResumeObjectKey({
        applicationId: null,
        candidateId: resume.candidateId,
        fileName: resume.fileName,
        organizationId: resume.candidate.organizationId,
        resumeId: resume.id,
      });
    const mimeType = resume.mimeType || this.resolveMimeType(path.extname(resume.fileName).toLowerCase());

    if (this.uploadsStorageService.getProvider() === "s3") {
      const signedDownload = await this.uploadsStorageService.createSignedDownloadTarget({
        contentType: mimeType,
        disposition,
        fileName: resume.fileName,
        key: storagePath,
      });

      return {
        kind: "redirect",
        url: signedDownload.url,
      } satisfies ResumeDownload;
    }

    try {
      const localDownload = await this.uploadsStorageService.openLocalObject({
        contentType: mimeType,
        key: storagePath,
      });

      return {
        kind: "stream",
        file: localDownload.file,
        fileName: resume.fileName,
        inline: disposition === "inline",
        mimeType,
      } satisfies ResumeDownload;
    } catch {
      throw new NotFoundException("Resume file not found");
    }
  }

  private async findOrganizationCandidateOrFail(id: string, organizationId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: {
        id: this.requireString(id, "candidateId"),
        organizationId,
      },
    });

    if (!candidate) {
      throw new NotFoundException("Candidate not found");
    }

    return candidate;
  }

  private async findOrganizationApplicationOrFail(id: string, organizationId: string) {
    const application = await this.prisma.application.findFirst({
      where: {
        id: this.requireString(id, "applicationId"),
        candidate: {
          organizationId,
        },
        job: {
          organizationId,
        },
      },
      include: {
        candidate: true,
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return application;
  }

  private async findPublishedApplicationOrFail(id: string) {
    const application = await this.prisma.application.findFirst({
      where: {
        id: this.requireString(id, "applicationId"),
        job: {
          status: JobStatus.PUBLISHED,
        },
      },
      include: {
        candidate: true,
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return application;
  }

  private async findOrganizationPendingResumeOrFail(resumeId: string, organizationId: string) {
    const resume = await this.prisma.resume.findFirst({
      where: {
        id: this.requireString(resumeId, "resumeId"),
        candidate: {
          organizationId,
        },
      },
      include: {
        candidate: true,
      },
    });

    if (!resume) {
      throw new NotFoundException("Resume not found");
    }

    return resume;
  }

  private async findPublishedPendingResumeOrFail(resumeId: string) {
    const resume = await this.prisma.resume.findFirst({
      where: {
        id: this.requireString(resumeId, "resumeId"),
        application: {
          job: {
            status: JobStatus.PUBLISHED,
          },
        },
      },
      include: {
        candidate: true,
      },
    });

    if (!resume) {
      throw new NotFoundException("Resume not found");
    }

    return resume;
  }

  private validateResumeFile(file: UploadedResumeFile | undefined) {
    if (!file) {
      throw new BadRequestException("file is required");
    }

    if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException("file must not be empty");
    }

    const metadata = this.validateResumeMetadata({
      fileName: file.originalname,
      fileSizeBytes: file.size,
      mimeType: file.mimetype,
    });
    this.validateResumeFileSignature(file.buffer, metadata.originalName);

    return {
      buffer: file.buffer,
      mimeType: metadata.mimeType,
      originalName: metadata.originalName,
      size: metadata.size,
    };
  }

  private validateSignedUploadMetadata(createSignedResumeUploadDto: CreateSignedResumeUploadDto) {
    if (this.uploadsStorageService.getProvider() !== "s3") {
      throw new BadRequestException("Signed uploads require FILE_STORAGE_PROVIDER to be set to s3");
    }

    const uploadMetadata = this.normalizeSignedUploadInput(createSignedResumeUploadDto);

    return this.validateResumeMetadata({
      fileName: uploadMetadata.fileName,
      fileSizeBytes: this.normalizeFileSizeBytes(uploadMetadata.fileSizeBytes),
      mimeType: this.normalizeSignedUploadMimeType(uploadMetadata.mimeType, uploadMetadata.fileName),
    });
  }

  private async persistResumeUpload(input: {
    applicationId: string | null;
    candidateId: string;
    candidateProfile: {
      fullName: string;
      email: string;
      phone: string | null;
      headline: string | null;
    };
    file: {
      buffer: Buffer;
      mimeType: string;
      originalName: string;
      size: number;
    };
    organizationId: string;
  }) {
    const resumeId = randomUUID();
    const storagePath = this.uploadsStorageService.buildResumeObjectKey({
      applicationId: input.applicationId,
      candidateId: input.candidateId,
      fileName: input.file.originalName,
      organizationId: input.organizationId,
      resumeId,
    });

    await this.uploadsStorageService.uploadObject({
      body: input.file.buffer,
      contentType: input.file.mimeType,
      key: storagePath,
    });

    try {
      const resume = await this.prisma.$transaction(async (tx) => {
        const nextVersion = await this.getNextResumeVersion(tx, input.candidateId);

        await tx.resume.updateMany({
          where: {
            candidateId: input.candidateId,
            isCurrent: true,
          },
          data: {
            isCurrent: false,
          },
        });

        const createdResume = await tx.resume.create({
          data: {
            id: resumeId,
            candidateId: input.candidateId,
            applicationId: input.applicationId,
            fileName: input.file.originalName,
            fileUrl: this.buildResumeFileUrl(resumeId),
            storagePath,
            mimeType: input.file.mimeType,
            fileSizeBytes: input.file.size,
            version: nextVersion,
            isCurrent: true,
            extractedText: null,
            parsedData: createStoredResumeParseState("QUEUED") as Prisma.InputJsonValue,
          },
        });

        await tx.candidate.update({
          where: { id: input.candidateId },
          data: { updatedAt: new Date() },
        });

        return createdResume;
      });

      await this.enqueueResumeParseJob(resumeId);

      return this.serializeResume(resume);
    } catch (error) {
      await this.uploadsStorageService.deleteObject(storagePath);
      throw error;
    }
  }

  private async createSignedResumeUploadPlan(input: {
    applicationId: string | null;
    candidateId: string;
    file: {
      mimeType: string;
      originalName: string;
      size: number;
    };
    isPublic?: boolean;
    organizationId: string;
  }) {
    const resumeId = randomUUID();
    const storagePath = this.uploadsStorageService.buildResumeObjectKey({
      applicationId: input.applicationId,
      candidateId: input.candidateId,
      fileName: input.file.originalName,
      organizationId: input.organizationId,
      resumeId,
    });

    const resume = await this.prisma.$transaction(async (tx) => {
      const nextVersion = await this.getNextResumeVersion(tx, input.candidateId);

      await tx.resume.updateMany({
        where: {
          candidateId: input.candidateId,
          isCurrent: true,
        },
        data: {
          isCurrent: false,
        },
      });

      const createdResume = await tx.resume.create({
        data: {
          id: resumeId,
          candidateId: input.candidateId,
          applicationId: input.applicationId,
          fileName: input.file.originalName,
          fileUrl: this.buildResumeFileUrl(resumeId),
          storagePath,
          mimeType: input.file.mimeType,
          fileSizeBytes: input.file.size,
          version: nextVersion,
          isCurrent: true,
          parsedData: createStoredResumeParseState("PENDING_UPLOAD") as Prisma.InputJsonValue,
        },
      });

      await tx.candidate.update({
        where: { id: input.candidateId },
        data: { updatedAt: new Date() },
      });

      return createdResume;
    });

    let signedUpload: SignedUploadTarget;

    try {
      signedUpload = await this.uploadsStorageService.createSignedUploadTarget({
        contentType: input.file.mimeType,
        key: storagePath,
      });
    } catch (error) {
      await this.prisma.resume.deleteMany({
        where: {
          id: resumeId,
        },
      });
      throw error;
    }

    return this.serializeSignedUploadPlan(resume, signedUpload, Boolean(input.isPublic));
  }

  private async completePendingSignedUpload(resume: ResumeRecord & { candidate: { organizationId: string } }) {
    const parseState = parseStoredResumeParseState(resume.parsedData);

    if (parseState.status === "COMPLETED" || parseState.status === "PROCESSING" || parseState.status === "QUEUED") {
      return this.serializeResume(resume);
    }

    if (parseState.status !== "PENDING_UPLOAD") {
      throw new BadRequestException("Resume is not waiting for a signed upload");
    }

    const metadata = await this.uploadsStorageService.getObjectMetadata(resume.storagePath ?? "");

    if (metadata.contentLength !== null && metadata.contentLength !== (resume.fileSizeBytes ?? 0)) {
      throw new BadRequestException("Uploaded resume size does not match the signed upload plan");
    }

    if (
      metadata.contentType &&
      resume.mimeType &&
      metadata.contentType.toLowerCase() !== resume.mimeType.toLowerCase()
    ) {
      throw new BadRequestException("Uploaded resume content type does not match the signed upload plan");
    }

    const updatedResume = await this.prisma.resume.update({
      where: { id: resume.id },
      data: {
        parsedData: createStoredResumeParseState("QUEUED") as Prisma.InputJsonValue,
      },
    });

    await this.enqueueResumeParseJob(resume.id);

    return this.serializeResume(updatedResume);
  }

  private async validateApplicationLink(
    organizationId: string,
    candidateId: string,
    applicationId: unknown,
  ) {
    const normalizedApplicationId = this.normalizeOptionalId(applicationId, "applicationId");

    if (!normalizedApplicationId) {
      return null;
    }

    const application = await this.prisma.application.findFirst({
      where: {
        id: normalizedApplicationId,
        candidateId,
        candidate: {
          organizationId,
        },
        job: {
          organizationId,
        },
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found for this candidate");
    }

    return application.id;
  }

  private buildResumeFileUrl(resumeId: string) {
    return `/api/uploads/resumes/${resumeId}/file`;
  }

  private async getNextResumeVersion(
    tx: Pick<PrismaService, "resume">,
    candidateId: string,
  ) {
    const latestResume = await tx.resume.findFirst({
      where: {
        candidateId,
      },
      orderBy: [
        { version: "desc" },
        { createdAt: "desc" },
      ],
    });

    return (latestResume?.version ?? 0) + 1;
  }

  private buildResumePreviewUrl(resumeId: string) {
    return this.canPreviewResumeMimeType("application/pdf")
      ? `/api/uploads/resumes/${resumeId}/preview`
      : `/api/uploads/resumes/${resumeId}/preview`;
  }

  private resolveMimeType(fileExtension: string) {
    switch (fileExtension) {
      case ".pdf":
        return "application/pdf";
      case ".doc":
        return "application/msword";
      case ".docx":
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      default:
        return "application/octet-stream";
    }
  }

  private requireString(value: unknown, fieldName: string) {
    if (typeof value !== "string") {
      throw new BadRequestException(`${fieldName} is required`);
    }

    const normalized = value.trim();

    if (normalized.length === 0) {
      throw new BadRequestException(`${fieldName} is required`);
    }

    return normalized;
  }

  private normalizeOptionalId(value: unknown, fieldName: string) {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (typeof value !== "string") {
      throw new BadRequestException(`${fieldName} must be a string`);
    }

    const normalized = value.trim();

    if (normalized.length === 0) {
      return undefined;
    }

    return normalized;
  }

  private validateResumeMetadata(input: {
    fileName: unknown;
    fileSizeBytes: unknown;
    mimeType: unknown;
  }) {
    const originalName = this.requireString(input.fileName, "file");
    const fileExtension = path.extname(originalName).toLowerCase();
    const acceptedExtensions: readonly string[] = ACCEPTED_RESUME_EXTENSIONS;

    if (!acceptedExtensions.includes(fileExtension)) {
      throw new BadRequestException(
        `file format must be one of: ${ACCEPTED_RESUME_EXTENSIONS.join(", ")}`,
      );
    }

    const normalizedMimeType = this.requireString(input.mimeType, "file mimetype").toLowerCase();
    const acceptedMimeTypes: readonly string[] = ACCEPTED_RESUME_MIME_TYPES;

    if (!acceptedMimeTypes.includes(normalizedMimeType)) {
      throw new BadRequestException(
        `file type must be one of: ${ACCEPTED_RESUME_MIME_TYPES.join(", ")}`,
      );
    }

    if (typeof input.fileSizeBytes !== "number" || Number.isNaN(input.fileSizeBytes)) {
      throw new BadRequestException("fileSizeBytes must be a number");
    }

    if (input.fileSizeBytes <= 0) {
      throw new BadRequestException("fileSizeBytes must be greater than zero");
    }

    const maxFileSizeBytes = getResumeUploadMaxFileSizeBytes();

    if (input.fileSizeBytes > maxFileSizeBytes) {
      throw new PayloadTooLargeException(
        `file must be ${Number((maxFileSizeBytes / (1024 * 1024)).toFixed(2))} MB or smaller`,
      );
    }

    return {
      mimeType: normalizedMimeType,
      originalName,
      size: input.fileSizeBytes,
    };
  }

  private normalizeFileSizeBytes(value: unknown) {
    if (typeof value === "number") {
      return value;
    }

    if (typeof value === "string" && value.trim().length > 0) {
      const parsedValue = Number(value);

      return Number.isFinite(parsedValue) ? parsedValue : value;
    }

    return value;
  }

  private normalizeSignedUploadInput(value: unknown) {
    const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
    const fileName = input.fileName ?? input.name ?? input.filename;
    const mimeType = input.mimeType ?? input.type ?? input.contentType;
    const fileSizeBytes = input.fileSizeBytes ?? input.size ?? input.fileSize;

    return {
      fileName: this.requireString(fileName, "fileName"),
      fileSizeBytes,
      mimeType,
    };
  }

  private normalizeSignedUploadMimeType(value: unknown, fileName: string) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value;
    }

    return this.resolveMimeType(path.extname(fileName).toLowerCase());
  }

  private validateResumeFileSignature(buffer: Buffer, fileName: string) {
    const extension = path.extname(fileName).toLowerCase();

    if (extension === ".pdf" && buffer.subarray(0, 4).toString("ascii") !== "%PDF") {
      throw new BadRequestException("PDF resume content does not match the .pdf file extension");
    }

    if (extension === ".docx" && buffer.subarray(0, 2).toString("ascii") !== "PK") {
      throw new BadRequestException("DOCX resume content does not match the .docx file extension");
    }

    if (extension === ".doc") {
      const oleSignature = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

      if (!buffer.subarray(0, oleSignature.length).equals(oleSignature)) {
        throw new BadRequestException("DOC resume content does not match the .doc file extension");
      }
    }
  }

  private canPreviewResumeMimeType(mimeType: string) {
    return mimeType === "application/pdf";
  }

  private serializeResume(resume: ResumeRecord): SerializedUploadedResume {
    const mimeType = resume.mimeType ?? "application/octet-stream";
    const canPreview = this.canPreviewResumeMimeType(mimeType);
    const parseState = parseStoredResumeParseState(resume.parsedData);

    return {
      id: resume.id,
      candidateId: resume.candidateId,
      applicationId: resume.applicationId ?? null,
      fileName: resume.fileName,
      fileUrl: resume.fileUrl,
      previewUrl: canPreview ? this.buildResumePreviewUrl(resume.id) : null,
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

  private serializeSignedUploadPlan(
    resume: ResumeRecord,
    signedUpload: SignedUploadTarget,
    isPublic: boolean,
  ): SignedResumeUploadPlan {
    return {
      ...this.serializeResume(resume),
      completeUrl: isPublic
        ? `/api/uploads/public/resumes/${resume.id}/complete`
        : `/api/uploads/resumes/${resume.id}/complete`,
      expiresAt: signedUpload.expiresAt,
      uploadHeaders: signedUpload.headers,
      uploadMethod: signedUpload.method,
      uploadUrl: signedUpload.url,
    };
  }

  private async enqueueResumeParseJob(resumeId: string) {
    try {
      await this.bullMqProducerService.enqueueResumeParse({
        resumeId,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      await this.prisma.resume.update({
        where: { id: resumeId },
        data: {
          parsedData: createStoredResumeParseState("FAILED", {
            completedAt: new Date().toISOString(),
            error: `Unable to queue resume parsing: ${message}`,
          }) as Prisma.InputJsonValue,
        },
      });

      this.logger.warn(`Resume upload saved but BullMQ resume parsing could not be queued: ${message}`);
    }
  }
}

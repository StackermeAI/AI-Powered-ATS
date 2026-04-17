import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, mkdir, rm, writeFile } from "node:fs/promises";
import * as path from "node:path";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  StreamableFile,
} from "@nestjs/common";
import { JobStatus } from "@ai-powered-ats/db";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import {
  ACCEPTED_RESUME_EXTENSIONS,
  ACCEPTED_RESUME_MIME_TYPES,
  getResumeUploadMaxFileSizeBytes,
  getResumeUploadRules,
  getUploadsStorageRoot,
} from "./uploads.constants";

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
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  extractedText: string | null;
  createdAt: string;
};

export type ResumeDownload = {
  file: StreamableFile;
  fileName: string;
  mimeType: string;
};

type ResumeRecord = {
  id: string;
  candidateId: string;
  fileName: string;
  fileUrl: string;
  extractedText: string | null;
  createdAt: Date;
  applicationId?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  storagePath?: string | null;
};

type ResumeDownloadRecord = {
  id: string;
  candidateId: string;
  fileName: string;
  extractedText: string | null;
  createdAt: Date;
  storagePath?: string | null;
  mimeType?: string | null;
  candidate: {
    organizationId: string;
  };
};

@Injectable()
export class UploadsService {
  constructor(private readonly prisma: PrismaService) {}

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
    const applicationId = await this.validateApplicationLink(
      currentUser.organizationId,
      candidate.id,
      uploadResumeInput?.applicationId,
    );

    return this.persistResumeUpload({
      organizationId: candidate.organizationId,
      candidateId: candidate.id,
      applicationId,
      file: validatedFile,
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

    return this.persistResumeUpload({
      organizationId: application.candidate.organizationId,
      candidateId: application.candidateId,
      applicationId: application.id,
      file: validatedFile,
    });
  }

  async uploadPublicApplicationResume(applicationId: string, file: UploadedResumeFile | undefined) {
    const application = await this.findPublishedApplicationOrFail(applicationId);
    const validatedFile = this.validateResumeFile(file);

    return this.persistResumeUpload({
      organizationId: application.candidate.organizationId,
      candidateId: application.candidateId,
      applicationId: application.id,
      file: validatedFile,
    });
  }

  async downloadResumeFile(resumeId: string, currentUser: AuthenticatedUser) {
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

    const storagePath = this.resolveAbsoluteStoragePath(
      resume.storagePath ||
        this.buildResumeStoragePath(
          resume.candidate.organizationId,
          resume.candidateId,
          resume.id,
          path.extname(resume.fileName).toLowerCase(),
        ),
    );

    try {
      await access(storagePath);
    } catch {
      throw new NotFoundException("Resume file not found");
    }

    return {
      file: new StreamableFile(createReadStream(storagePath)),
      fileName: resume.fileName,
      mimeType: resume.mimeType || this.resolveMimeType(path.extname(resume.fileName).toLowerCase()),
    } satisfies ResumeDownload;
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

  private validateResumeFile(file: UploadedResumeFile | undefined) {
    if (!file) {
      throw new BadRequestException("file is required");
    }

    if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException("file must not be empty");
    }

    const originalName = this.requireString(file.originalname, "file");
    const fileExtension = path.extname(originalName).toLowerCase();
    const acceptedExtensions: readonly string[] = ACCEPTED_RESUME_EXTENSIONS;

    if (!acceptedExtensions.includes(fileExtension)) {
      throw new BadRequestException(
        `file format must be one of: ${ACCEPTED_RESUME_EXTENSIONS.join(", ")}`,
      );
    }

    const normalizedMimeType = this.requireString(file.mimetype, "file mimetype").toLowerCase();
    const acceptedMimeTypes: readonly string[] = ACCEPTED_RESUME_MIME_TYPES;

    if (!acceptedMimeTypes.includes(normalizedMimeType)) {
      throw new BadRequestException(
        `file type must be one of: ${ACCEPTED_RESUME_MIME_TYPES.join(", ")}`,
      );
    }

    const maxFileSizeBytes = getResumeUploadMaxFileSizeBytes();

    if (file.size > maxFileSizeBytes) {
      throw new PayloadTooLargeException(
        `file must be ${Number((maxFileSizeBytes / (1024 * 1024)).toFixed(2))} MB or smaller`,
      );
    }

    return {
      buffer: file.buffer,
      mimeType: normalizedMimeType,
      originalName,
      size: file.size,
    };
  }

  private async persistResumeUpload(input: {
    organizationId: string;
    candidateId: string;
    applicationId: string | null;
    file: {
      buffer: Buffer;
      mimeType: string;
      originalName: string;
      size: number;
    };
  }) {
    const resumeId = randomUUID();
    const fileExtension = path.extname(input.file.originalName).toLowerCase();
    const relativeStoragePath = this.buildResumeStoragePath(
      input.organizationId,
      input.candidateId,
      resumeId,
      fileExtension,
    );
    const absoluteStoragePath = this.resolveAbsoluteStoragePath(relativeStoragePath);

    await mkdir(path.dirname(absoluteStoragePath), { recursive: true });
    await writeFile(absoluteStoragePath, input.file.buffer);

    try {
      const resume = await this.prisma.$transaction(async (tx) => {
        const createdResume = await tx.resume.create({
          data: {
            id: resumeId,
            candidateId: input.candidateId,
            applicationId: input.applicationId,
            fileName: input.file.originalName,
            fileUrl: this.buildResumeFileUrl(resumeId),
            storagePath: relativeStoragePath,
            mimeType: input.file.mimeType,
            fileSizeBytes: input.file.size,
          },
        });

        await tx.candidate.update({
          where: { id: input.candidateId },
          data: { updatedAt: new Date() },
        });

        return createdResume;
      });

      return this.serializeResume(resume);
    } catch (error) {
      await rm(absoluteStoragePath, { force: true });
      throw error;
    }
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

  private buildResumeStoragePath(
    organizationId: string,
    candidateId: string,
    resumeId: string,
    fileExtension: string,
  ) {
    return path.join(
      organizationId,
      candidateId,
      `${resumeId}${fileExtension}`,
    );
  }

  private resolveAbsoluteStoragePath(storagePath: string) {
    return path.join(getUploadsStorageRoot(), storagePath);
  }

  private buildResumeFileUrl(resumeId: string) {
    return `/api/uploads/resumes/${resumeId}/file`;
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

  private serializeResume(resume: ResumeRecord): SerializedUploadedResume {
    return {
      id: resume.id,
      candidateId: resume.candidateId,
      applicationId: resume.applicationId ?? null,
      fileName: resume.fileName,
      fileUrl: resume.fileUrl,
      storagePath: resume.storagePath ?? "",
      mimeType: resume.mimeType ?? "application/octet-stream",
      fileSizeBytes: resume.fileSizeBytes ?? 0,
      extractedText: resume.extractedText,
      createdAt: resume.createdAt.toISOString(),
    };
  }
}

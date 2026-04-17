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
import type { Resume } from "@ai-powered-ats/db";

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
  fileName: string;
  fileUrl: string;
  extractedText: string | null;
  createdAt: string;
};

export type ResumeDownload = {
  file: StreamableFile;
  fileName: string;
  mimeType: string;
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
    file: UploadedResumeFile | undefined,
  ) {
    const candidate = await this.findOrganizationCandidateOrFail(candidateId, currentUser.organizationId);
    const validatedFile = this.validateResumeFile(file);
    const resumeId = randomUUID();
    const fileExtension = path.extname(validatedFile.originalName).toLowerCase();
    const storagePath = this.buildResumeStoragePath(candidate.organizationId, candidate.id, resumeId, fileExtension);

    await mkdir(path.dirname(storagePath), { recursive: true });
    await writeFile(storagePath, validatedFile.buffer);

    try {
      const resume = await this.prisma.$transaction(async (tx) => {
        const createdResume = await tx.resume.create({
          data: {
            id: resumeId,
            candidateId: candidate.id,
            fileName: validatedFile.originalName,
            fileUrl: this.buildResumeFileUrl(resumeId),
          },
        });

        await tx.candidate.update({
          where: { id: candidate.id },
          data: { updatedAt: new Date() },
        });

        return createdResume;
      });

      return this.serializeResume(resume);
    } catch (error) {
      await rm(storagePath, { force: true });
      throw error;
    }
  }

  async downloadResumeFile(resumeId: string, currentUser: AuthenticatedUser) {
    const resume = await this.prisma.resume.findFirst({
      where: {
        id: this.requireString(resumeId, "resumeId"),
        candidate: {
          organizationId: currentUser.organizationId,
        },
      },
      include: {
        candidate: true,
      },
    });

    if (!resume) {
      throw new NotFoundException("Resume not found");
    }

    const fileExtension = path.extname(resume.fileName).toLowerCase();
    const storagePath = this.buildResumeStoragePath(
      resume.candidate.organizationId,
      resume.candidateId,
      resume.id,
      fileExtension,
    );

    try {
      await access(storagePath);
    } catch {
      throw new NotFoundException("Resume file not found");
    }

    return {
      file: new StreamableFile(createReadStream(storagePath)),
      fileName: resume.fileName,
      mimeType: this.resolveMimeType(fileExtension),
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
      originalName,
      size: file.size,
    };
  }

  private buildResumeStoragePath(
    organizationId: string,
    candidateId: string,
    resumeId: string,
    fileExtension: string,
  ) {
    return path.join(
      getUploadsStorageRoot(),
      organizationId,
      candidateId,
      `${resumeId}${fileExtension}`,
    );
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

  private serializeResume(resume: Resume): SerializedUploadedResume {
    return {
      id: resume.id,
      candidateId: resume.candidateId,
      fileName: resume.fileName,
      fileUrl: resume.fileUrl,
      extractedText: resume.extractedText,
      createdAt: resume.createdAt.toISOString(),
    };
  }
}

import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CreateSignedResumeUploadDto } from "./dto/create-signed-resume-upload.dto";
import { UploadResumeDto } from "./dto/upload-resume.dto";
import { getResumeUploadMaxFileSizeBytes, RESUME_UPLOAD_FIELD_NAME } from "./uploads.constants";
import { UploadsService } from "./uploads.service";

type UploadedResumeFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
};

type ResponseWithHeaders = {
  redirect(url: string): void;
  setHeader(name: string, value: string): void;
};

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("uploads")
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Public()
  @Get("resumes/rules")
  getResumeRules() {
    return this.uploadsService.getResumeUploadRules();
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post("resumes/candidates/:candidateId")
  @UseInterceptors(
    FileInterceptor(RESUME_UPLOAD_FIELD_NAME, {
      storage: memoryStorage(),
      limits: {
        fileSize: getResumeUploadMaxFileSizeBytes(),
      },
    }),
  )
  uploadCandidateResume(
    @Param("candidateId") candidateId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() uploadResumeDto: UploadResumeDto,
    @UploadedFile() file: UploadedResumeFile | undefined,
  ) {
    return this.uploadsService.uploadCandidateResume(currentUser, candidateId, uploadResumeDto, file);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post("resumes/candidates/:candidateId/signed-upload")
  createCandidateSignedUpload(
    @Param("candidateId") candidateId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() createSignedResumeUploadDto: CreateSignedResumeUploadDto,
  ) {
    return this.uploadsService.createCandidateSignedUpload(
      currentUser,
      candidateId,
      createSignedResumeUploadDto,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post("resumes/applications/:applicationId")
  @UseInterceptors(
    FileInterceptor(RESUME_UPLOAD_FIELD_NAME, {
      storage: memoryStorage(),
      limits: {
        fileSize: getResumeUploadMaxFileSizeBytes(),
      },
    }),
  )
  uploadApplicationResume(
    @Param("applicationId") applicationId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @UploadedFile() file: UploadedResumeFile | undefined,
  ) {
    return this.uploadsService.uploadApplicationResume(currentUser, applicationId, file);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post("resumes/applications/:applicationId/signed-upload")
  createApplicationSignedUpload(
    @Param("applicationId") applicationId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() createSignedResumeUploadDto: CreateSignedResumeUploadDto,
  ) {
    return this.uploadsService.createApplicationSignedUpload(
      currentUser,
      applicationId,
      createSignedResumeUploadDto,
    );
  }

  @Public()
  @Post("public/applications/:applicationId/resume")
  @UseInterceptors(
    FileInterceptor(RESUME_UPLOAD_FIELD_NAME, {
      storage: memoryStorage(),
      limits: {
        fileSize: getResumeUploadMaxFileSizeBytes(),
      },
    }),
  )
  uploadPublicApplicationResume(
    @Param("applicationId") applicationId: string,
    @UploadedFile() file: UploadedResumeFile | undefined,
  ) {
    return this.uploadsService.uploadPublicApplicationResume(applicationId, file);
  }

  @Public()
  @Post("public/applications/:applicationId/resume/signed-upload")
  createPublicApplicationSignedUpload(
    @Param("applicationId") applicationId: string,
    @Body() createSignedResumeUploadDto: CreateSignedResumeUploadDto,
  ) {
    return this.uploadsService.createPublicApplicationSignedUpload(
      applicationId,
      createSignedResumeUploadDto,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post("resumes/:resumeId/complete")
  completeSignedResumeUpload(
    @Param("resumeId") resumeId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.uploadsService.completeSignedResumeUpload(resumeId, currentUser);
  }

  @Public()
  @Post("public/resumes/:resumeId/complete")
  completePublicSignedResumeUpload(@Param("resumeId") resumeId: string) {
    return this.uploadsService.completePublicSignedResumeUpload(resumeId);
  }

  @Get("resumes/:resumeId/file")
  @Header("Cache-Control", "no-store")
  async downloadResumeFile(
    @Param("resumeId") resumeId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Res({ passthrough: true }) response: ResponseWithHeaders,
  ) {
    const download = await this.uploadsService.downloadResumeFile(resumeId, currentUser);

    if (download.kind === "redirect") {
      response.redirect(download.url);
      return;
    }

    response.setHeader(
      "Content-Disposition",
      `attachment; filename="${this.escapeHeaderValue(download.fileName)}"`,
    );
    response.setHeader("Content-Type", download.mimeType);

    return download.file;
  }

  @Get("resumes/:resumeId/preview")
  @Header("Cache-Control", "no-store")
  async previewResumeFile(
    @Param("resumeId") resumeId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Res({ passthrough: true }) response: ResponseWithHeaders,
  ) {
    const preview = await this.uploadsService.previewResumeFile(resumeId, currentUser);

    if (preview.kind === "redirect") {
      response.redirect(preview.url);
      return;
    }

    response.setHeader(
      "Content-Disposition",
      `${preview.inline ? "inline" : "attachment"}; filename="${this.escapeHeaderValue(preview.fileName)}"`,
    );
    response.setHeader("Content-Type", preview.mimeType);

    return preview.file;
  }

  private escapeHeaderValue(value: string) {
    return value.replace(/"/g, "");
  }
}

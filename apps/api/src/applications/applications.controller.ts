import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { Public } from "../common/decorators/public.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { ApplicationsService } from "./applications.service";
import { ApplyToJobDto } from "./dto/apply-to-job.dto";
import { ListApplicationsDto } from "./dto/list-applications.dto";
import { PublicApplyDto } from "./dto/public-apply.dto";
import { UpdateApplicationReviewDto } from "./dto/update-application-review.dto";
import { UpdateApplicationStageDto } from "./dto/update-application-stage.dto";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("applications")
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Get("stages")
  getDefaultPipeline() {
    return this.applicationsService.getDefaultPipeline();
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post("apply")
  applyToJob(@CurrentUser() currentUser: AuthenticatedUser, @Body() applyToJobDto: ApplyToJobDto) {
    return this.applicationsService.applyToJob(currentUser, applyToJobDto);
  }

  @Public()
  @Post("public/apply")
  applyToPublishedJob(@Body() publicApplyDto: PublicApplyDto) {
    return this.applicationsService.applyToPublishedJob(publicApplyDto);
  }

  @Get()
  listApplications(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() listApplicationsDto: ListApplicationsDto,
  ) {
    return this.applicationsService.listApplications(currentUser, listApplicationsDto);
  }

  @Get(":id")
  getApplicationById(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.applicationsService.getApplicationById(id, currentUser);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post(":id/score")
  scoreApplication(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.applicationsService.scoreApplication(id, currentUser);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post(":id/summary")
  generateSummary(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.applicationsService.generateSummary(id, currentUser);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post(":id/interview-kit")
  generateInterviewKit(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.applicationsService.generateInterviewKit(id, currentUser);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post(":id/match")
  matchApplication(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.applicationsService.matchApplication(id, currentUser);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Patch(":id/stage")
  updateStage(
    @Param("id") id: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() updateApplicationStageDto: UpdateApplicationStageDto,
  ) {
    return this.applicationsService.updateStage(id, currentUser, updateApplicationStageDto);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Patch(":id/review")
  updateReview(
    @Param("id") id: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() updateApplicationReviewDto: UpdateApplicationReviewDto,
  ) {
    return this.applicationsService.updateReview(id, currentUser, updateApplicationReviewDto);
  }
}

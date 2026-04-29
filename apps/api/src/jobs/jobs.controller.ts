import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";
import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { Public } from "../common/decorators/public.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CreateJobDto } from "./dto/create-job.dto";
import { ListJobsDto } from "./dto/list-jobs.dto";
import { UpdateJobDto } from "./dto/update-job.dto";
import { JobsService } from "./jobs.service";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("jobs")
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Public()
  @Get("public")
  listPublishedJobs() {
    return this.jobsService.listPublishedJobs();
  }

  @Public()
  @Get("public/:id")
  getPublishedJobById(@Param("id") id: string) {
    return this.jobsService.getPublishedJobById(id);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post()
  createJob(@CurrentUser() currentUser: AuthenticatedUser, @Body() createJobDto: CreateJobDto) {
    return this.jobsService.createJob(currentUser, createJobDto);
  }

  @Get()
  listJobs(@CurrentUser() currentUser: AuthenticatedUser, @Query() listJobsDto: ListJobsDto) {
    return this.jobsService.listJobs(currentUser, listJobsDto);
  }

  @Get("slug-availability")
  checkSlugAvailability(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query("slug") slug: string,
    @Query("excludeJobId") excludeJobId?: string,
  ) {
    return this.jobsService.checkSlugAvailability(currentUser, slug, excludeJobId);
  }

  @Get(":id/readiness")
  getJobReadiness(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.jobsService.getJobReadiness(id, currentUser);
  }

  @Get(":id")
  getJobById(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.jobsService.getJobById(id, currentUser);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Patch(":id")
  updateJobById(
    @Param("id") id: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() updateJobDto: UpdateJobDto,
  ) {
    return this.jobsService.updateJobById(id, currentUser, updateJobDto);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post(":id/publish")
  publishJob(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.jobsService.publishJob(id, currentUser);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post(":id/unpublish")
  unpublishJob(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.jobsService.unpublishJob(id, currentUser);
  }
}

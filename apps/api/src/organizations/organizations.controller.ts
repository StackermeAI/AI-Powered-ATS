import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { AddOrganizationMemberDto } from "./dto/add-organization-member.dto";
import { CreateOrganizationDto } from "./dto/create-organization.dto";
import { OrganizationsService } from "./organizations.service";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("organizations")
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Public()
  @Post()
  createOrganization(@Body() createOrganizationDto: CreateOrganizationDto) {
    return this.organizationsService.createOrganizationWithOwner(createOrganizationDto);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER, UserRole.HIRING_MANAGER)
  @Get("me")
  getMyOrganization(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.organizationsService.getOrganizationProfile(currentUser.organizationId);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER, UserRole.HIRING_MANAGER)
  @Get("me/analytics/summary")
  getMyOrganizationAnalyticsSummary(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.organizationsService.getOrganizationAnalyticsSnapshot(
      currentUser.organizationId,
      currentUser,
    );
  }

  @OrganizationAccess({ paramKey: "organizationId" })
  @Get(":organizationId")
  getOrganizationById(
    @Param("organizationId") organizationId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.organizationsService.getOrganizationProfileById(
      organizationId,
      currentUser.organizationId,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER, UserRole.HIRING_MANAGER)
  @OrganizationAccess({ paramKey: "organizationId" })
  @Get(":organizationId/analytics/summary")
  getOrganizationAnalyticsSummary(
    @Param("organizationId") organizationId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.organizationsService.getOrganizationAnalyticsSnapshot(
      organizationId,
      currentUser,
    );
  }

  @Roles(UserRole.ADMIN)
  @Get("me/background-jobs/failures")
  listMyOrganizationBackgroundJobFailures(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query("limit") limit?: string,
  ) {
    return this.organizationsService.listBackgroundJobFailures(
      currentUser.organizationId,
      currentUser,
      limit ? Number.parseInt(limit, 10) : undefined,
    );
  }

  @Roles(UserRole.ADMIN)
  @Post("me/members")
  addMember(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() addOrganizationMemberDto: AddOrganizationMemberDto,
  ) {
    return this.organizationsService.addMember(currentUser, addOrganizationMemberDto);
  }

  @Roles(UserRole.ADMIN)
  @OrganizationAccess({ paramKey: "organizationId" })
  @Get(":organizationId/background-jobs/failures")
  listOrganizationBackgroundJobFailures(
    @Param("organizationId") organizationId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query("limit") limit?: string,
  ) {
    return this.organizationsService.listBackgroundJobFailures(
      organizationId,
      currentUser,
      limit ? Number.parseInt(limit, 10) : undefined,
    );
  }

  @Roles(UserRole.ADMIN)
  @OrganizationAccess({ paramKey: "organizationId" })
  @Post(":organizationId/members")
  addMemberToOrganization(
    @Param("organizationId") organizationId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() addOrganizationMemberDto: AddOrganizationMemberDto,
  ) {
    return this.organizationsService.addMemberToOrganization(
      organizationId,
      currentUser,
      addOrganizationMemberDto,
    );
  }
}

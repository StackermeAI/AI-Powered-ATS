import { Body, Controller, Get, Post } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { AddOrganizationMemberDto } from "./dto/add-organization-member.dto";
import { CreateOrganizationDto } from "./dto/create-organization.dto";
import { OrganizationsService } from "./organizations.service";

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

  @Roles(UserRole.ADMIN)
  @Post("me/members")
  addMember(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() addOrganizationMemberDto: AddOrganizationMemberDto,
  ) {
    return this.organizationsService.addMember(currentUser, addOrganizationMemberDto);
  }
}

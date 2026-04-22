import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CandidatesService } from "./candidates.service";
import { CreateCandidateDto } from "./dto/create-candidate.dto";
import { SearchCandidatesDto } from "./dto/search-candidates.dto";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("candidates")
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Post()
  createCandidate(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() createCandidateDto: CreateCandidateDto,
  ) {
    return this.candidatesService.createCandidate(currentUser, createCandidateDto);
  }

  @Get()
  listCandidates(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() searchCandidatesDto: SearchCandidatesDto,
  ) {
    return this.candidatesService.listCandidates(currentUser, searchCandidatesDto);
  }

  @OrganizationAccess({ paramKey: "organizationId" })
  @Get("organization/:organizationId")
  listCandidatesByOrganization(
    @Param("organizationId") organizationId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.candidatesService.listCandidatesByOrganization(organizationId, currentUser);
  }

  @Get(":id")
  getCandidateById(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.candidatesService.getCandidateById(id, currentUser);
  }
}

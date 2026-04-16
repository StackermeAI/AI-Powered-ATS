import { Body, Controller, Get, Param, Patch } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UsersService } from "./users.service";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get("me")
  getCurrentUser(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.usersService.getProfile(currentUser.id);
  }

  @Patch("me")
  updateCurrentUser(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.usersService.updateOwnProfile(currentUser, updateProfileDto);
  }

  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @Get(":id")
  getUserById(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.usersService.getOrganizationUserProfile(id, currentUser.organizationId);
  }

  @Roles(UserRole.ADMIN)
  @Patch(":id")
  updateUserById(
    @Param("id") id: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.updateUserAsAdmin(id, currentUser, updateUserDto);
  }
}

import { Controller, Get, Param, ParseIntPipe, Post, Query } from "@nestjs/common";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { NotificationsService } from "./notifications.service";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  listNotifications(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query("limit", new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.notificationsService.listNotifications(currentUser, limit);
  }

  @Post(":id/read")
  markAsRead(@Param("id") id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    return this.notificationsService.markAsRead(id, currentUser);
  }

  @Post("read-all")
  markAllAsRead(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.notificationsService.markAllAsRead(currentUser);
  }
}

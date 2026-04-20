import { Controller, Get, Query } from "@nestjs/common";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { ActivityService } from "./activity.service";
import { ListActivityLogsDto } from "./dto/list-activity-logs.dto";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("activity-logs")
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Get()
  listActivityLogs(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() listActivityLogsDto: ListActivityLogsDto,
  ) {
    return this.activityService.listActivityLogs(currentUser, listActivityLogsDto);
  }
}

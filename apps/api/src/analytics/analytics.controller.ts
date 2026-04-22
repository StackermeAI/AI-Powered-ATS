import { Controller, Get, Query } from "@nestjs/common";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import {
  AnalyticsService,
  type DashboardFunnelResponse,
  type DashboardJobsResponse,
  type DashboardSourcesResponse,
  type DashboardSummaryResponse,
} from "./analytics.service";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("analytics/dashboard")
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get("summary")
  getDashboardSummary(@CurrentUser() currentUser: AuthenticatedUser): Promise<DashboardSummaryResponse> {
    return this.analyticsService.getDashboardSummary(currentUser);
  }

  @Get("funnel")
  getDashboardFunnel(@CurrentUser() currentUser: AuthenticatedUser): Promise<DashboardFunnelResponse> {
    return this.analyticsService.getDashboardFunnel(currentUser);
  }

  @Get("sources")
  listDashboardSources(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query("limit") limit?: string,
  ): Promise<DashboardSourcesResponse> {
    return this.analyticsService.listDashboardSources(currentUser, limit);
  }

  @Get("jobs")
  listDashboardJobs(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query("limit") limit?: string,
  ): Promise<DashboardJobsResponse> {
    return this.analyticsService.listDashboardJobs(currentUser, limit);
  }
}

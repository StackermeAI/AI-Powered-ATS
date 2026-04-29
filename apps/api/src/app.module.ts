import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ActivityModule } from "./activity/activity.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { ApplicationsModule } from "./applications/applications.module";
import { AuthModule } from "./auth/auth.module";
import { BillingModule } from "./billing/billing.module";
import { CandidatesModule } from "./candidates/candidates.module";
import { RateLimitGuard } from "./common/guards/rate-limit.guard";
import { CsrfGuard } from "./common/guards/csrf.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { OrganizationAccessGuard } from "./common/guards/organization-access.guard";
import { EmailModule } from "./email/email.module";
import { HealthModule } from "./health/health.module";
import { JobsModule } from "./jobs/jobs.module";
import { AiModule } from "./modules/ai/ai.module";
import { NotesModule } from "./notes/notes.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { ObservabilityModule } from "./observability/observability.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { PrismaModule } from "./prisma/prisma.module";
import { BullMqModule } from "./queue/bullmq.module";
import { UploadsModule } from "./uploads/uploads.module";
import { UsersModule } from "./users/users.module";

@Module({
  imports: [
    PrismaModule,
    BullMqModule,
    ObservabilityModule,
    AiModule,
    EmailModule,
    HealthModule,
    NotificationsModule,
    ActivityModule,
    AnalyticsModule,
    OrganizationsModule,
    UsersModule,
    JobsModule,
    CandidatesModule,
    ApplicationsModule,
    NotesModule,
    AuthModule,
    BillingModule,
    UploadsModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: OrganizationAccessGuard,
    },
  ],
})
export class AppModule {}

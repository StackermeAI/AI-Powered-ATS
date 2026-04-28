import { Module } from "@nestjs/common";

import { ActivityModule } from "../activity/activity.module";
import { BillingModule } from "../billing/billing.module";
import { EmailModule } from "../email/email.module";
import { UsersModule } from "../users/users.module";
import { OrganizationsController } from "./organizations.controller";
import { OrganizationsService } from "./organizations.service";

@Module({
  imports: [UsersModule, EmailModule, ActivityModule, BillingModule],
  controllers: [OrganizationsController],
  providers: [OrganizationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}

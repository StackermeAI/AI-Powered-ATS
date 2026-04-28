import { Module } from "@nestjs/common";

import { ActivityModule } from "../activity/activity.module";
import { BillingModule } from "../billing/billing.module";
import { AiModule } from "../modules/ai/ai.module";
import { JobsController } from "./jobs.controller";
import { JobParserService } from "./job-parser.service";
import { JobsService } from "./jobs.service";

@Module({
  imports: [AiModule, ActivityModule, BillingModule],
  controllers: [JobsController],
  providers: [JobsService, JobParserService],
  exports: [JobsService, JobParserService],
})
export class JobsModule {}

import { Module } from "@nestjs/common";

import { ActivityModule } from "../activity/activity.module";
import { EmailModule } from "../email/email.module";
import { AiModule } from "../modules/ai/ai.module";
import { ApplicationInterviewKitService } from "./application-interview-kit.service";
import { ApplicationScoringService } from "./application-scoring.service";
import { ApplicationSummaryService } from "./application-summary.service";
import { ApplicationsController } from "./applications.controller";
import { ApplicationsService } from "./applications.service";

@Module({
  imports: [AiModule, ActivityModule, EmailModule],
  controllers: [ApplicationsController],
  providers: [
    ApplicationsService,
    ApplicationScoringService,
    ApplicationSummaryService,
    ApplicationInterviewKitService,
  ],
  exports: [
    ApplicationsService,
    ApplicationScoringService,
    ApplicationSummaryService,
    ApplicationInterviewKitService,
  ],
})
export class ApplicationsModule {}

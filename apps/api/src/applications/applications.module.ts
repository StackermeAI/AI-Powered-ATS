import { Module } from "@nestjs/common";

import { ApplicationScoringService } from "./application-scoring.service";
import { ApplicationSummaryService } from "./application-summary.service";
import { ApplicationsController } from "./applications.controller";
import { ApplicationsService } from "./applications.service";

@Module({
  controllers: [ApplicationsController],
  providers: [ApplicationsService, ApplicationScoringService, ApplicationSummaryService],
  exports: [ApplicationsService, ApplicationScoringService, ApplicationSummaryService],
})
export class ApplicationsModule {}

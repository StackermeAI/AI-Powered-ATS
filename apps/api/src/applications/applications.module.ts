import { Module } from "@nestjs/common";

import { ApplicationScoringService } from "./application-scoring.service";
import { ApplicationsController } from "./applications.controller";
import { ApplicationsService } from "./applications.service";

@Module({
  controllers: [ApplicationsController],
  providers: [ApplicationsService, ApplicationScoringService],
  exports: [ApplicationsService, ApplicationScoringService],
})
export class ApplicationsModule {}

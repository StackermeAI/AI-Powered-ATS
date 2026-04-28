import { Module } from "@nestjs/common";

import { ActivityModule } from "../activity/activity.module";
import { BillingModule } from "../billing/billing.module";
import { AiModule } from "../modules/ai/ai.module";
import { CandidatesController } from "./candidates.controller";
import { CandidatesService } from "./candidates.service";

@Module({
  imports: [AiModule, ActivityModule, BillingModule],
  controllers: [CandidatesController],
  providers: [CandidatesService],
  exports: [CandidatesService],
})
export class CandidatesModule {}

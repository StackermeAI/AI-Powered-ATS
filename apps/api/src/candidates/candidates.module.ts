import { Module } from "@nestjs/common";

import { ActivityModule } from "../activity/activity.module";
import { AiModule } from "../modules/ai/ai.module";
import { CandidatesController } from "./candidates.controller";
import { CandidatesService } from "./candidates.service";

@Module({
  imports: [AiModule, ActivityModule],
  controllers: [CandidatesController],
  providers: [CandidatesService],
  exports: [CandidatesService],
})
export class CandidatesModule {}

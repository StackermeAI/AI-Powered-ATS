import { Module } from "@nestjs/common";

import { AiModule } from "../modules/ai/ai.module";
import { JobsController } from "./jobs.controller";
import { JobParserService } from "./job-parser.service";
import { JobsService } from "./jobs.service";

@Module({
  imports: [AiModule],
  controllers: [JobsController],
  providers: [JobsService, JobParserService],
  exports: [JobsService, JobParserService],
})
export class JobsModule {}

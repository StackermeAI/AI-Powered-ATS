import { Module } from "@nestjs/common";

import { JobsController } from "./jobs.controller";
import { JobParserService } from "./job-parser.service";
import { JobsService } from "./jobs.service";

@Module({
  controllers: [JobsController],
  providers: [JobsService, JobParserService],
  exports: [JobsService, JobParserService],
})
export class JobsModule {}

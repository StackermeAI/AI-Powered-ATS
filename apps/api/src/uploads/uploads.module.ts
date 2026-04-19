import { Module } from "@nestjs/common";

import { AiModule } from "../modules/ai/ai.module";
import { UploadsController } from "./uploads.controller";
import { ResumeParserService } from "./resume-parser.service";
import { UploadsStorageService } from "./uploads-storage.service";
import { UploadsService } from "./uploads.service";

@Module({
  imports: [AiModule],
  controllers: [UploadsController],
  providers: [UploadsService, UploadsStorageService, ResumeParserService],
  exports: [UploadsService, UploadsStorageService, ResumeParserService],
})
export class UploadsModule {}

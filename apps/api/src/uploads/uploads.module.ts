import { Module } from "@nestjs/common";

import { UploadsController } from "./uploads.controller";
import { ResumeParserService } from "./resume-parser.service";
import { UploadsStorageService } from "./uploads-storage.service";
import { UploadsService } from "./uploads.service";

@Module({
  controllers: [UploadsController],
  providers: [UploadsService, UploadsStorageService, ResumeParserService],
  exports: [UploadsService, UploadsStorageService, ResumeParserService],
})
export class UploadsModule {}

import { Module } from "@nestjs/common";

import { UploadsController } from "./uploads.controller";
import { UploadsStorageService } from "./uploads-storage.service";
import { UploadsService } from "./uploads.service";

@Module({
  controllers: [UploadsController],
  providers: [UploadsService, UploadsStorageService],
  exports: [UploadsService, UploadsStorageService],
})
export class UploadsModule {}

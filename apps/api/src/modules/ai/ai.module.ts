import { Module } from "@nestjs/common";

import { AiModuleService } from "./ai.service";

@Module({
  providers: [AiModuleService],
  exports: [AiModuleService],
})
export class AiModule {}

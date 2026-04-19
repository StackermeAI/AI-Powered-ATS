import { Module } from "@nestjs/common";

import { EmbeddingContentService } from "./embedding-content.service";
import { EmbeddingVectorService } from "./embedding-vector.service";
import { AiModuleService } from "./ai.service";

@Module({
  providers: [AiModuleService, EmbeddingContentService, EmbeddingVectorService],
  exports: [AiModuleService, EmbeddingContentService, EmbeddingVectorService],
})
export class AiModule {}

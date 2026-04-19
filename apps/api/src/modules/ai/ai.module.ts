import { Module } from "@nestjs/common";

import { EmbeddingContentService } from "./embedding-content.service";
import { EmbeddingVectorService } from "./embedding-vector.service";
import { AiModuleService } from "./ai.service";
import { SemanticMatchingService } from "./semantic-matching.service";

@Module({
  providers: [AiModuleService, EmbeddingContentService, EmbeddingVectorService, SemanticMatchingService],
  exports: [AiModuleService, EmbeddingContentService, EmbeddingVectorService, SemanticMatchingService],
})
export class AiModule {}

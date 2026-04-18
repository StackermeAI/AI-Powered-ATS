import { Injectable } from "@nestjs/common";

export type AiConfigurationSnapshot = {
  configured: boolean;
  defaultEmbeddingModel: string;
  defaultResponseModel: string;
};

@Injectable()
export class AiModuleService {
  getConfiguration(): AiConfigurationSnapshot {
    return {
      configured: Boolean(process.env.OPENAI_API_KEY),
      defaultEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small",
      defaultResponseModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    };
  }
}

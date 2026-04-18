import { Injectable } from "@nestjs/common";

import loadEnvConfig from "../../config/env.config";

export type AiConfigurationSnapshot = {
  configured: boolean;
  baseURL?: string;
  defaultEmbeddingModel: string;
  defaultResponseModel: string;
  maxRetries: number;
  timeoutMs: number;
};

@Injectable()
export class AiModuleService {
  getConfiguration(): AiConfigurationSnapshot {
    const config = loadEnvConfig();

    return {
      configured: Boolean(config.openai.apiKey),
      baseURL: config.openai.baseURL,
      defaultEmbeddingModel: config.openai.embeddingModel,
      defaultResponseModel: config.openai.model,
      maxRetries: config.openai.maxRetries,
      timeoutMs: config.openai.timeoutMs,
    };
  }
}

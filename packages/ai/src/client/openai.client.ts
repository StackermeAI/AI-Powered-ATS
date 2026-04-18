import OpenAI, { type ClientOptions } from "openai";

import { assertOpenAIConfigured, getOpenAIConfig, type OpenAIConfig } from "../config/openai.config";

export type AiPromptMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ResponseRequest = {
  messages: readonly AiPromptMessage[];
  model?: string;
};

type EmbeddingRequest = {
  input: string;
  model?: string;
};

function getClientCacheKey(config: OpenAIConfig) {
  return JSON.stringify({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    organization: config.organization,
    project: config.project,
    timeoutMs: config.timeoutMs,
    maxRetries: config.maxRetries,
    defaultModel: config.defaultModel,
    defaultEmbeddingModel: config.defaultEmbeddingModel,
  });
}

export function formatPromptMessages(messages: readonly AiPromptMessage[]) {
  return messages.map((message) => `${message.role.toUpperCase()}: ${message.content}`).join("\n\n");
}

export function createOpenAIClient(config: OpenAIConfig = getOpenAIConfig()) {
  assertOpenAIConfigured(config);

  const options: ClientOptions = {
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    organization: config.organization,
    project: config.project,
    timeout: config.timeoutMs,
    maxRetries: config.maxRetries,
  };

  return new OpenAI(options);
}

let openAIClient: OpenAI | undefined;
let openAIClientCacheKey: string | undefined;

export function getOpenAIClient() {
  const config = getOpenAIConfig();
  const cacheKey = getClientCacheKey(config);

  if (!openAIClient || openAIClientCacheKey !== cacheKey) {
    openAIClient = createOpenAIClient(config);
    openAIClientCacheKey = cacheKey;
  }

  return openAIClient;
}

export class OpenAIClientWrapper {
  constructor(
    private readonly client: OpenAI = getOpenAIClient(),
    private readonly config: OpenAIConfig = getOpenAIConfig(),
  ) {}

  async createResponse(request: ResponseRequest) {
    return this.client.responses.create({
      model: request.model ?? this.config.defaultModel,
      input: formatPromptMessages(request.messages),
    });
  }

  async createEmbedding(request: EmbeddingRequest) {
    return this.client.embeddings.create({
      model: request.model ?? this.config.defaultEmbeddingModel,
      input: request.input,
    });
  }
}

let openAIClientWrapper: OpenAIClientWrapper | undefined;
let openAIClientWrapperCacheKey: string | undefined;

export function getOpenAIClientWrapper() {
  const config = getOpenAIConfig();
  const cacheKey = getClientCacheKey(config);

  if (!openAIClientWrapper || openAIClientWrapperCacheKey !== cacheKey) {
    openAIClientWrapper = new OpenAIClientWrapper(getOpenAIClient(), config);
    openAIClientWrapperCacheKey = cacheKey;
  }

  return openAIClientWrapper;
}

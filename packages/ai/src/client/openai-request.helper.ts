import { parseJsonResponse } from "../utils/parse-json";
import { toAiError } from "../errors/openai.error";
import { getOpenAIClientWrapper, type AiPromptMessage } from "./openai.client";

type StructuredResponseRequest = {
  operation: string;
  messages: readonly AiPromptMessage[];
  model?: string;
};

type EmbeddingRequest = {
  operation: string;
  input: string;
  model?: string;
};

export async function requestStructuredResponse<T>({
  operation,
  messages,
  model,
}: StructuredResponseRequest): Promise<T> {
  try {
    const response = await getOpenAIClientWrapper().createResponse({
      messages,
      model,
    });

    return parseJsonResponse<T>(response.output_text, { operation });
  } catch (error) {
    throw toAiError(error, operation);
  }
}

export async function requestEmbedding({
  operation,
  input,
  model,
}: EmbeddingRequest): Promise<number[]> {
  try {
    const response = await getOpenAIClientWrapper().createEmbedding({
      input,
      model,
    });

    return response.data[0]?.embedding ?? [];
  } catch (error) {
    throw toAiError(error, operation);
  }
}

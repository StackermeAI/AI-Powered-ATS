import { DEFAULT_EMBEDDING_MODEL, getOpenAIClient } from "../client/openai.client";

export class EmbeddingService {
  async createEmbedding(input: string): Promise<number[]> {
    const client = getOpenAIClient();

    const response = await client.embeddings.create({
      model: DEFAULT_EMBEDDING_MODEL,
      input,
    });

    return response.data[0]?.embedding ?? [];
  }
}

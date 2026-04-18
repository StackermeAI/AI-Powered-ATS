import { requestEmbedding } from "../client/openai-request.helper";

export class EmbeddingService {
  async createEmbedding(input: string): Promise<number[]> {
    return requestEmbedding({
      operation: "embedding.create",
      input,
    });
  }
}

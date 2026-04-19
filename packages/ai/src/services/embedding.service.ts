import { requestEmbedding } from "../client/openai-request.helper";

export class EmbeddingService {
  async createEmbedding(input: string): Promise<number[]> {
    return requestEmbedding({
      operation: "embedding.create",
      input: this.normalizeInput(input),
    });
  }

  async createEmbeddings(inputs: string[]): Promise<number[][]> {
    return Promise.all(inputs.map((input) => this.createEmbedding(input)));
  }

  private normalizeInput(input: string) {
    return input
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/[^\S\n]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
}

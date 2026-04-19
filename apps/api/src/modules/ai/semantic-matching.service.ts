import { Injectable, NotFoundException } from "@nestjs/common";
import { EmbeddingEntityType } from "@ai-powered-ats/db";

import { PrismaService } from "../../prisma/prisma.service";

type CandidateJobMatchInput = {
  candidateId: string;
  jobId: string;
  organizationId: string;
  aiScore?: number | null;
};

export type SemanticMatchResult = {
  semanticScore: number;
  hybridScore: number;
};

const SCORE_PRECISION = 2;

@Injectable()
export class SemanticMatchingService {
  constructor(private readonly prisma: PrismaService) {}

  async matchCandidateToJob(input: CandidateJobMatchInput): Promise<SemanticMatchResult> {
    const [candidateVector, jobVector] = await Promise.all([
      this.prisma.embeddingVector.findFirst({
        where: {
          organizationId: input.organizationId,
          entityType: EmbeddingEntityType.CANDIDATE,
          entityId: input.candidateId,
        },
      }),
      this.prisma.embeddingVector.findFirst({
        where: {
          organizationId: input.organizationId,
          entityType: EmbeddingEntityType.JOB,
          entityId: input.jobId,
        },
      }),
    ]);

    if (!candidateVector) {
      throw new NotFoundException("Candidate vector not found");
    }

    if (!jobVector) {
      throw new NotFoundException("Job vector not found");
    }

    const cosineSimilarity = this.calculateCosineSimilarity(candidateVector.vector, jobVector.vector);
    const semanticScore = this.normalizeCosineToScore(cosineSimilarity);
    const hybridScore = this.calculateHybridScore(semanticScore, input.aiScore ?? null);

    return {
      semanticScore,
      hybridScore,
    };
  }

  private calculateCosineSimilarity(left: number[], right: number[]) {
    if (left.length === 0 || right.length === 0 || left.length !== right.length) {
      throw new NotFoundException("Embedding vectors are missing or incompatible");
    }

    let dotProduct = 0;
    let leftMagnitude = 0;
    let rightMagnitude = 0;

    for (let index = 0; index < left.length; index += 1) {
      const leftValue = left[index] ?? 0;
      const rightValue = right[index] ?? 0;

      dotProduct += leftValue * rightValue;
      leftMagnitude += leftValue * leftValue;
      rightMagnitude += rightValue * rightValue;
    }

    const denominator = Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude);

    if (denominator === 0) {
      return 0;
    }

    return dotProduct / denominator;
  }

  private normalizeCosineToScore(cosineSimilarity: number) {
    const clampedSimilarity = Math.max(-1, Math.min(1, cosineSimilarity));
    const normalizedScore = ((clampedSimilarity + 1) / 2) * 100;

    return this.roundScore(normalizedScore);
  }

  private calculateHybridScore(semanticScore: number, aiScore: number | null) {
    if (aiScore === null || aiScore === undefined) {
      return semanticScore;
    }

    return this.roundScore((semanticScore * 0.5) + (aiScore * 0.5));
  }

  private roundScore(value: number) {
    return Number(value.toFixed(SCORE_PRECISION));
  }
}

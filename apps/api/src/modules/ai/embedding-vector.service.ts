import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import {
  EmbeddingEntityType,
  type EmbeddingVector,
  type Prisma,
} from "@ai-powered-ats/db";
import { EmbeddingService, type ResumeParseResult } from "@ai-powered-ats/ai";

import { PrismaService } from "../../prisma/prisma.service";
import { AiModuleService } from "./ai.service";
import { EmbeddingContentService } from "./embedding-content.service";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

type JobEmbeddingInput = {
  entityId: string;
  organizationId: string;
  title: string;
  department: string | null;
  location: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
};

type ResumeEmbeddingInput = {
  entityId: string;
  organizationId: string;
  fileName: string;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
};

type CandidateEmbeddingInput = {
  entityId: string;
  organizationId: string;
  fullName: string;
  email: string;
  phone: string | null;
  headline: string | null;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
};

type PreparedEmbeddingInput = {
  entityId: string;
  entityType: EmbeddingEntityType;
  organizationId: string;
  sourceText: string;
};

type PreparedEmbeddingRecord = PreparedEmbeddingInput & {
  contentHash: string;
  dimensions: number;
  model: string;
  vector: number[];
};

@Injectable()
export class EmbeddingVectorService {
  private readonly embeddingService = new EmbeddingService();

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiModuleService: AiModuleService,
    private readonly embeddingContentService: EmbeddingContentService,
  ) {}

  async upsertJobVector(
    input: JobEmbeddingInput,
    prismaClient: PrismaClientLike = this.prisma,
  ): Promise<EmbeddingVector> {
    const preparedRecord = await this.prepareEmbeddingRecord({
      entityId: input.entityId,
      entityType: EmbeddingEntityType.JOB,
      organizationId: input.organizationId,
      sourceText: this.embeddingContentService.buildJobContent(input),
    });

    return this.upsertPreparedRecord(preparedRecord, prismaClient);
  }

  async upsertResumeVector(
    input: ResumeEmbeddingInput,
    prismaClient: PrismaClientLike = this.prisma,
  ): Promise<EmbeddingVector> {
    const preparedRecord = await this.prepareEmbeddingRecord({
      entityId: input.entityId,
      entityType: EmbeddingEntityType.RESUME,
      organizationId: input.organizationId,
      sourceText: this.embeddingContentService.buildResumeContent(input),
    });

    return this.upsertPreparedRecord(preparedRecord, prismaClient);
  }

  async upsertCandidateVector(
    input: CandidateEmbeddingInput,
    prismaClient: PrismaClientLike = this.prisma,
  ): Promise<EmbeddingVector> {
    const preparedRecord = await this.prepareEmbeddingRecord({
      entityId: input.entityId,
      entityType: EmbeddingEntityType.CANDIDATE,
      organizationId: input.organizationId,
      sourceText: this.embeddingContentService.buildCandidateContent(input),
    });

    return this.upsertPreparedRecord(preparedRecord, prismaClient);
  }

  async prepareResumeVectorRecord(input: ResumeEmbeddingInput) {
    return this.prepareEmbeddingRecord({
      entityId: input.entityId,
      entityType: EmbeddingEntityType.RESUME,
      organizationId: input.organizationId,
      sourceText: this.embeddingContentService.buildResumeContent(input),
    });
  }

  async prepareCandidateVectorRecord(input: CandidateEmbeddingInput) {
    return this.prepareEmbeddingRecord({
      entityId: input.entityId,
      entityType: EmbeddingEntityType.CANDIDATE,
      organizationId: input.organizationId,
      sourceText: this.embeddingContentService.buildCandidateContent(input),
    });
  }

  async savePreparedRecord(
    preparedRecord: PreparedEmbeddingRecord,
    prismaClient: PrismaClientLike = this.prisma,
  ): Promise<EmbeddingVector> {
    return this.upsertPreparedRecord(preparedRecord, prismaClient);
  }

  private async prepareEmbeddingRecord(input: PreparedEmbeddingInput): Promise<PreparedEmbeddingRecord> {
    if (!input.sourceText) {
      throw new Error(`Cannot create an embedding for an empty ${input.entityType.toLowerCase()} source.`);
    }

    const vector = await this.embeddingService.createEmbedding(input.sourceText);

    if (vector.length === 0) {
      throw new Error(`Embedding generation returned an empty vector for ${input.entityType.toLowerCase()}.`);
    }

    return {
      ...input,
      contentHash: this.createContentHash(input.sourceText),
      dimensions: vector.length,
      model: this.aiModuleService.getConfiguration().defaultEmbeddingModel,
      vector,
    };
  }

  private upsertPreparedRecord(
    preparedRecord: PreparedEmbeddingRecord,
    prismaClient: PrismaClientLike,
  ): Promise<EmbeddingVector> {
    return prismaClient.embeddingVector.upsert({
      where: {
        entityType_entityId: {
          entityType: preparedRecord.entityType,
          entityId: preparedRecord.entityId,
        },
      },
      create: preparedRecord,
      update: {
        organizationId: preparedRecord.organizationId,
        sourceText: preparedRecord.sourceText,
        contentHash: preparedRecord.contentHash,
        model: preparedRecord.model,
        dimensions: preparedRecord.dimensions,
        vector: preparedRecord.vector,
      },
    });
  }

  private createContentHash(content: string) {
    return createHash("sha256").update(content).digest("hex");
  }
}

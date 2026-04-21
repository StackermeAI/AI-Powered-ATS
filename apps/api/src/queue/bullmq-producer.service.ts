import { Injectable, OnModuleDestroy } from "@nestjs/common";
import {
  addApplicationScoreJob,
  addEmailJob,
  addEmbeddingJob,
  addInterviewGenerateJob,
  addResumeParseJob,
  createAiTaskQueue,
  createEmailQueue,
  createEmbeddingQueue,
  createResumeQueue,
  type ApplicationScoreJobData,
  type EmailJobData,
  type EmbeddingJobData,
  type InterviewGenerateJobData,
  type ResumeParseJobData,
} from "@ai-powered-ats/queue";

@Injectable()
export class BullMqProducerService implements OnModuleDestroy {
  private readonly resumeQueue = createResumeQueue();
  private readonly aiTaskQueue = createAiTaskQueue();
  private readonly embeddingQueue = createEmbeddingQueue();
  private readonly emailQueue = createEmailQueue();

  async enqueueResumeParse(data: ResumeParseJobData) {
    return addResumeParseJob(this.resumeQueue, data, {
      jobId: `resume:parse:${data.resumeId}`,
    });
  }

  async enqueueApplicationScore(data: ApplicationScoreJobData) {
    return addApplicationScoreJob(this.aiTaskQueue, data, {
      jobId: `application:score:${data.applicationId}`,
    });
  }

  async enqueueInterviewGenerate(data: InterviewGenerateJobData) {
    return addInterviewGenerateJob(this.aiTaskQueue, data, {
      jobId: `application:interview:${data.applicationId}`,
    });
  }

  async enqueueEmbedding(data: EmbeddingJobData) {
    return addEmbeddingJob(this.embeddingQueue, data, {
      jobId: `embedding:${data.entityType}:${data.entityId}`,
    });
  }

  async enqueueEmail(data: EmailJobData) {
    return addEmailJob(this.emailQueue, data);
  }

  async onModuleDestroy() {
    await Promise.allSettled([
      this.resumeQueue.close(),
      this.aiTaskQueue.close(),
      this.embeddingQueue.close(),
      this.emailQueue.close(),
    ]);
  }
}

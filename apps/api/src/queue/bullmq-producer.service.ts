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
  prepareBackgroundJobData,
  QUEUE_NAMES,
  type ApplicationScoreJobData,
  type EmailJobData,
  type EmbeddingJobData,
  type InterviewGenerateJobData,
  type ResumeParseJobData,
} from "@ai-powered-ats/queue";

@Injectable()
export class BullMqProducerService implements OnModuleDestroy {
  private resumeQueue?: ReturnType<typeof createResumeQueue>;
  private aiTaskQueue?: ReturnType<typeof createAiTaskQueue>;
  private embeddingQueue?: ReturnType<typeof createEmbeddingQueue>;
  private emailQueue?: ReturnType<typeof createEmailQueue>;

  async enqueueResumeParse(data: ResumeParseJobData) {
    return addResumeParseJob(this.getResumeQueue(), prepareBackgroundJobData(data, {
      entityId: data.resumeId,
      entityType: "resume",
      operation: "resume.parse",
      queueName: QUEUE_NAMES.resumeProcessing,
      source: "api",
      trigger: "resume-upload",
    }), {
      jobId: `resume:parse:${data.resumeId}`,
    });
  }

  async enqueueApplicationScore(data: ApplicationScoreJobData) {
    return addApplicationScoreJob(this.getAiTaskQueue(), prepareBackgroundJobData(data, {
      entityId: data.applicationId,
      entityType: "application",
      operation: "application.score",
      queueName: QUEUE_NAMES.aiTasks,
      source: "api",
      trigger: "application-score-request",
    }), {
      jobId: `application:score:${data.applicationId}`,
    });
  }

  async enqueueInterviewGenerate(data: InterviewGenerateJobData) {
    return addInterviewGenerateJob(this.getAiTaskQueue(), prepareBackgroundJobData(data, {
      entityId: data.applicationId,
      entityType: "application",
      operation: "interview.generate",
      queueName: QUEUE_NAMES.aiTasks,
      source: "api",
      trigger: "interview-kit-request",
    }), {
      jobId: `application:interview:${data.applicationId}`,
    });
  }

  async enqueueEmbedding(data: EmbeddingJobData) {
    return addEmbeddingJob(this.getEmbeddingQueue(), prepareBackgroundJobData(data, {
      entityId: data.entityId,
      entityType: data.entityType,
      operation: "embedding.create",
      queueName: QUEUE_NAMES.aiEmbeddings,
      source: "api",
      trigger: "embedding-refresh",
    }), {
      jobId: `embedding:${data.entityType}:${data.entityId}`,
    });
  }

  async enqueueEmail(data: EmailJobData) {
    return addEmailJob(this.getEmailQueue(), prepareBackgroundJobData(data, {
      entityId: data.to,
      entityType: "email",
      operation: data.template === "daily-digest" ? "email.daily-digest" : "email.send",
      queueName: QUEUE_NAMES.emailDelivery,
      source: "api",
      trigger: data.template,
    }));
  }

  async onModuleDestroy() {
    await Promise.allSettled([
      this.resumeQueue?.close(),
      this.aiTaskQueue?.close(),
      this.embeddingQueue?.close(),
      this.emailQueue?.close(),
    ]);
  }

  private getResumeQueue() {
    this.resumeQueue ??= createResumeQueue();
    return this.resumeQueue;
  }

  private getAiTaskQueue() {
    this.aiTaskQueue ??= createAiTaskQueue();
    return this.aiTaskQueue;
  }

  private getEmbeddingQueue() {
    this.embeddingQueue ??= createEmbeddingQueue();
    return this.embeddingQueue;
  }

  private getEmailQueue() {
    this.emailQueue ??= createEmailQueue();
    return this.emailQueue;
  }
}

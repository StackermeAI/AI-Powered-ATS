import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { bullConnection, QUEUE_NAMES } from "@ai-powered-ats/queue";
import { Queue } from "bullmq";

type DeadLetterJobData = {
  attemptsMade: number;
  deadLetteredAt: string;
  failedAt: string | null;
  failureReason: string;
  jobId: string;
  jobMetadata: {
    entityId: string | null;
    entityType: string | null;
    operation: string;
    parentJobId: string | null;
    queuedAt: string;
    requestedBy: string | null;
    source: string;
    trigger: string | null;
  } | null;
  jobName: string;
  jobStatus: {
    completedAt: string | null;
    failedAt: string | null;
    lastError: string | null;
    lastEventAt: string;
    progressPercent: number | null;
    queueName: string;
    startedAt: string | null;
    status: string;
  } | null;
  originalData: Record<string, unknown>;
  originalQueueName: string;
  retryLimit: number;
};

export type SerializedDeadLetterJob = {
  attemptsMade: number;
  deadLetteredAt: string;
  failedAt: string | null;
  failureReason: string;
  id: string;
  jobId: string;
  jobMetadata: DeadLetterJobData["jobMetadata"];
  jobName: string;
  jobStatus: DeadLetterJobData["jobStatus"];
  originalQueueName: string;
  retryLimit: number;
};

export type SerializedDeadLetterJobList = {
  jobs: SerializedDeadLetterJob[];
  total: number;
};

@Injectable()
export class QueueAdminService implements OnModuleDestroy {
  private deadLetterQueue?: Queue<DeadLetterJobData>;

  async listFailedJobs(limit = 25): Promise<SerializedDeadLetterJobList> {
    const normalizedLimit = Math.min(Math.max(Math.trunc(limit) || 25, 1), 100);
    const deadLetterQueue = this.getDeadLetterQueue();
    const [jobs, counts] = await Promise.all([
      deadLetterQueue.getJobs(["waiting", "delayed", "prioritized"], 0, normalizedLimit - 1, false),
      deadLetterQueue.getJobCounts("waiting", "delayed", "prioritized"),
    ]);

    return {
      jobs: jobs.map((job: { id?: string | number | null; data: DeadLetterJobData }) =>
        this.serializeDeadLetterJob(job),
      ),
      total: (counts.waiting ?? 0) + (counts.delayed ?? 0) + (counts.prioritized ?? 0),
    };
  }

  async onModuleDestroy() {
    await this.deadLetterQueue?.close();
  }

  private getDeadLetterQueue() {
    this.deadLetterQueue ??= new Queue<DeadLetterJobData>(
      QUEUE_NAMES.deadLetter,
      {
        connection: bullConnection,
        defaultJobOptions: {
          attempts: 1,
          removeOnComplete: false,
          removeOnFail: false,
        },
      },
    );

    return this.deadLetterQueue;
  }

  private serializeDeadLetterJob(
    job: {
      id?: string | number | null;
      data: DeadLetterJobData;
    },
  ): SerializedDeadLetterJob {
    return {
      attemptsMade: job.data.attemptsMade,
      deadLetteredAt: job.data.deadLetteredAt,
      failedAt: job.data.failedAt,
      failureReason: job.data.failureReason,
      id: String(job.id ?? job.data.jobId),
      jobId: job.data.jobId,
      jobMetadata: job.data.jobMetadata,
      jobName: job.data.jobName,
      jobStatus: job.data.jobStatus,
      originalQueueName: job.data.originalQueueName,
      retryLimit: job.data.retryLimit,
    };
  }
}

import type { QueueName } from "../constants";
import {
  applicationScoreJob,
  analyticsRefreshJob,
  cleanupJob,
  deadLetterJob,
  emailDigestJob,
  emailSendJob,
  embeddingCreateJob,
  interviewGenerateJob,
  reminderDispatchJob,
  resumeParseJob,
} from "../jobs";

import type { RegisteredJobDefinition } from "./job.types";

type AnyRegisteredJobDefinition = RegisteredJobDefinition<any, unknown>;

export const jobRegistry = [
  resumeParseJob,
  applicationScoreJob,
  deadLetterJob,
  cleanupJob,
  reminderDispatchJob,
  analyticsRefreshJob,
  interviewGenerateJob,
  embeddingCreateJob,
  emailSendJob,
  emailDigestJob,
] as const satisfies readonly AnyRegisteredJobDefinition[];

const jobsByQueueName = new Map<QueueName, AnyRegisteredJobDefinition[]>();

for (const definition of jobRegistry) {
  const registeredJobs = jobsByQueueName.get(definition.queueName) ?? [];
  registeredJobs.push(definition);
  jobsByQueueName.set(definition.queueName, registeredJobs);
}

export function getRegisteredJobs(queueName: QueueName) {
  return jobsByQueueName.get(queueName) ?? [];
}

export function getRegisteredJob(queueName: QueueName, jobName: string) {
  return getRegisteredJobs(queueName).find((definition) => definition.name === jobName);
}

export function listRegisteredQueueNames() {
  return Array.from(jobsByQueueName.keys());
}

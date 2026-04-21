import { Queue, type JobsOptions } from "bullmq";

import { mergeRetryPolicy, retryPolicies } from "../config/retry-policy";
import { createQueueOptions } from "../connection/redis";
import { QUEUE_NAMES } from "../constants";
import { RESUME_PARSE_JOB_NAME, type ResumeParseJobData } from "../jobs/resume.parse.job";

export const RESUME_QUEUE_NAME = QUEUE_NAMES.resumeProcessing;

export function createResumeQueue() {
  return new Queue<ResumeParseJobData>(RESUME_QUEUE_NAME, createQueueOptions());
}

export function addResumeParseJob(
  queue: Queue<ResumeParseJobData>,
  data: ResumeParseJobData,
  options?: JobsOptions,
) {
  return queue.add(RESUME_PARSE_JOB_NAME, data, mergeRetryPolicy(retryPolicies.resumeParse, options));
}

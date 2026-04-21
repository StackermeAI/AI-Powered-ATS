import { Queue, type JobsOptions } from "bullmq";

import { createDeadLetterQueueOptions } from "../connection/redis";
import { QUEUE_NAMES } from "../constants";
import { DEAD_LETTER_JOB_NAME, type DeadLetterJobData } from "../jobs/dead-letter.job";

export const DEAD_LETTER_QUEUE_NAME = QUEUE_NAMES.deadLetter;

export function createDeadLetterQueue() {
  return new Queue<DeadLetterJobData>(DEAD_LETTER_QUEUE_NAME, createDeadLetterQueueOptions());
}

export function addDeadLetterJob(
  queue: Queue<DeadLetterJobData>,
  data: DeadLetterJobData,
  options?: JobsOptions,
) {
  return queue.add(DEAD_LETTER_JOB_NAME, data, options);
}

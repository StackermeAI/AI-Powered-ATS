import { createRegisteredWorker } from "./create-registered-worker";
import { AI_TASK_QUEUE_NAME } from "../queues/ai.queue";

export function createScoringWorker() {
  return createRegisteredWorker(AI_TASK_QUEUE_NAME);
}

if (require.main === module) {
  createScoringWorker();
}

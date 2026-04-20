import { createRegisteredWorker } from "./create-registered-worker";
import { AI_EMBEDDING_QUEUE_NAME } from "../queues/ai.queue";

export function createEmbeddingWorker() {
  return createRegisteredWorker(AI_EMBEDDING_QUEUE_NAME);
}

if (require.main === module) {
  createEmbeddingWorker();
}

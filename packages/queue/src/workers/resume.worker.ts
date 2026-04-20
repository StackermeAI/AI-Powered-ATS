import { createRegisteredWorker } from "./create-registered-worker";
import { RESUME_QUEUE_NAME } from "../queues/resume.queue";

export function createResumeWorker() {
  return createRegisteredWorker(RESUME_QUEUE_NAME);
}

if (require.main === module) {
  createResumeWorker();
}

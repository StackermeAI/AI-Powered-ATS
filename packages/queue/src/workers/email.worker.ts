import { createRegisteredWorker } from "./create-registered-worker";
import { EMAIL_QUEUE_NAME } from "../queues/email.queue";

export function createEmailWorker() {
  return createRegisteredWorker(EMAIL_QUEUE_NAME);
}

if (require.main === module) {
  createEmailWorker();
}

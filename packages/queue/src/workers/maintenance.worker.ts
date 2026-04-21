import { createRegisteredWorker } from "./create-registered-worker";
import { MAINTENANCE_QUEUE_NAME } from "../queues/maintenance.queue";

export function createMaintenanceWorker() {
  return createRegisteredWorker(MAINTENANCE_QUEUE_NAME);
}

if (require.main === module) {
  createMaintenanceWorker();
}

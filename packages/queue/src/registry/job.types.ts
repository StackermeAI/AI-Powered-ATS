import type { Job } from "bullmq";

import type { QueueName } from "../constants";

export type RegisteredJobHandler<Data = unknown, Result = unknown> = (
  job: Job<Data>,
) => Promise<Result>;

export type RegisteredJobDefinition<Data = unknown, Result = unknown> = {
  name: string;
  queueName: QueueName;
  process: RegisteredJobHandler<Data, Result>;
};

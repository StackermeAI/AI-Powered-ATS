import type { JobsOptions } from "bullmq";

type RetryPolicy = {
  attempts: number;
  backoff: NonNullable<JobsOptions["backoff"]>;
  removeOnFail?: JobsOptions["removeOnFail"];
};

const DEFAULT_REMOVE_ON_FAIL = 5000;

export const retryPolicies = {
  applicationScore: {
    attempts: 2,
    backoff: {
      delay: 30_000,
      type: "exponential",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
  deadLetter: {
    attempts: 1,
    backoff: {
      delay: 1000,
      type: "fixed",
    },
    removeOnFail: false,
  },
  emailDelivery: {
    attempts: 5,
    backoff: {
      delay: 60_000,
      type: "exponential",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
  embeddingCreate: {
    attempts: 4,
    backoff: {
      delay: 15_000,
      type: "exponential",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
  interviewGenerate: {
    attempts: 2,
    backoff: {
      delay: 20_000,
      type: "exponential",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
  resumeParse: {
    attempts: 2,
    backoff: {
      delay: 45_000,
      type: "exponential",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
  maintenanceCleanup: {
    attempts: 1,
    backoff: {
      delay: 1000,
      type: "fixed",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
  maintenanceReminders: {
    attempts: 2,
    backoff: {
      delay: 10_000,
      type: "exponential",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
  analyticsRefresh: {
    attempts: 2,
    backoff: {
      delay: 15_000,
      type: "exponential",
    },
    removeOnFail: DEFAULT_REMOVE_ON_FAIL,
  },
} as const satisfies Record<string, RetryPolicy>;

export function mergeRetryPolicy(
  policy: RetryPolicy,
  options?: JobsOptions,
): JobsOptions {
  return {
    attempts: policy.attempts,
    backoff: policy.backoff,
    removeOnFail: policy.removeOnFail,
    ...options,
  };
}

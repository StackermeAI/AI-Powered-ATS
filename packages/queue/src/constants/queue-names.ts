export const QUEUE_NAMES = {
  resumeProcessing: "resume-processing",
  aiTasks: "ai-tasks",
  aiEmbeddings: "ai-embeddings",
  emailDelivery: "email-delivery",
  deadLetter: "dead-letter",
  maintenance: "maintenance",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

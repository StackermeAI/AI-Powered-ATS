import * as Joi from "joi";

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "test", "production")
    .default("development"),
  PORT: Joi.number().default(3001),
  JWT_SECRET: Joi.string().min(16).default("development-only-jwt-secret"),
  JWT_EXPIRES_IN: Joi.string().default("7d"),
  REDIS_URL: Joi.string().uri({ scheme: [/rediss?/] }).default("redis://127.0.0.1:6379"),
  REDIS_CONNECT_TIMEOUT_MS: Joi.number().integer().positive().default(10000),
  REDIS_RETRY_BASE_DELAY_MS: Joi.number().integer().positive().default(250),
  REDIS_RETRY_MAX_DELAY_MS: Joi.number().integer().positive().default(5000),
  REDIS_RETRY_MAX_ATTEMPTS: Joi.number().integer().min(0).default(20),
  QUEUE_CONCURRENCY: Joi.number().integer().positive().default(5),
  OPENAI_API_KEY: Joi.string().trim().allow("").optional(),
  OPENAI_BASE_URL: Joi.string().uri({ scheme: [/https?/] }).allow("").optional(),
  OPENAI_ORGANIZATION: Joi.string().trim().allow("").optional(),
  OPENAI_PROJECT: Joi.string().trim().allow("").optional(),
  OPENAI_MODEL: Joi.string().trim().default("gpt-4o-mini"),
  OPENAI_EMBEDDING_MODEL: Joi.string().trim().default("text-embedding-3-small"),
  OPENAI_TIMEOUT_MS: Joi.number().integer().positive().default(30000),
  OPENAI_MAX_RETRIES: Joi.number().integer().min(0).default(2),
  SEED_ADMIN_PASSWORD: Joi.string().min(8).optional(),
  FILE_STORAGE_PROVIDER: Joi.string().valid("local", "s3").default("local"),
  UPLOAD_MAX_FILE_SIZE_MB: Joi.number().positive().default(5),
  UPLOAD_STORAGE_DIR: Joi.string().trim().default("storage/uploads"),
  S3_REGION: Joi.when("FILE_STORAGE_PROVIDER", {
    is: "s3",
    then: Joi.string().trim().required(),
    otherwise: Joi.string().trim().allow("").optional(),
  }),
  S3_BUCKET_NAME: Joi.when("FILE_STORAGE_PROVIDER", {
    is: "s3",
    then: Joi.string().trim().required(),
    otherwise: Joi.string().trim().allow("").optional(),
  }),
  S3_ACCESS_KEY_ID: Joi.when("FILE_STORAGE_PROVIDER", {
    is: "s3",
    then: Joi.string().trim().required(),
    otherwise: Joi.string().trim().allow("").optional(),
  }),
  S3_SECRET_ACCESS_KEY: Joi.when("FILE_STORAGE_PROVIDER", {
    is: "s3",
    then: Joi.string().trim().required(),
    otherwise: Joi.string().trim().allow("").optional(),
  }),
  S3_ENDPOINT: Joi.string().uri({ scheme: [/https?/] }).allow("").optional(),
  S3_FORCE_PATH_STYLE: Joi.boolean().default(false),
  S3_KEY_PREFIX: Joi.string().trim().default("ats"),
  S3_SIGNED_URL_EXPIRES_IN_SECONDS: Joi.number().integer().positive().default(900),
});

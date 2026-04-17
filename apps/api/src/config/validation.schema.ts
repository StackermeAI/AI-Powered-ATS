import * as Joi from "joi";

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "test", "production")
    .default("development"),
  PORT: Joi.number().default(3001),
  JWT_SECRET: Joi.string().min(16).default("development-only-jwt-secret"),
  JWT_EXPIRES_IN: Joi.string().default("7d"),
  SEED_ADMIN_PASSWORD: Joi.string().min(8).optional(),
  UPLOAD_MAX_FILE_SIZE_MB: Joi.number().positive().default(5),
  UPLOAD_STORAGE_DIR: Joi.string().trim().default("storage/uploads"),
});

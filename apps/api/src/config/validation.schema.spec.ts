import { describe, expect, it } from "@jest/globals";
import { validationSchema } from "./validation.schema";

const baseProductionEnv = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://postgres:1234@localhost:5432/ats_db",
  EMAIL_FROM_ADDRESS: "noreply@example.com",
  EMAIL_SMTP_HOST: "smtp.example.com",
  FILE_STORAGE_PROVIDER: "s3",
  JWT_SECRET: "production-jwt-secret-at-least-32-chars",
  S3_ACCESS_KEY_ID: "s3-access-key",
  S3_BUCKET_NAME: "ats-uploads",
  S3_REGION: "us-east-1",
  S3_SECRET_ACCESS_KEY: "s3-secret-key",
};

describe("validationSchema", () => {
  it("requires AI and Stripe configuration in production", () => {
    const { error } = validationSchema.validate(baseProductionEnv, {
      abortEarly: false,
      allowUnknown: true,
    });

    expect(error?.details.map((detail) => detail.path.join("."))).toEqual(
      expect.arrayContaining([
        "OPENAI_API_KEY",
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET",
        "STRIPE_PRO_PRICE_ID",
        "STRIPE_TEAM_PRICE_ID",
      ]),
    );
  });

  it("accepts production when advertised MVP integrations are configured", () => {
    const { error } = validationSchema.validate(
      {
        ...baseProductionEnv,
        OPENAI_API_KEY: "sk-production-openai-key",
        STRIPE_PRO_PRICE_ID: "price_pro",
        STRIPE_SECRET_KEY: "sk_live_or_test_key",
        STRIPE_TEAM_PRICE_ID: "price_team",
        STRIPE_WEBHOOK_SECRET: "whsec_secret",
      },
      {
        abortEarly: false,
        allowUnknown: true,
      },
    );

    expect(error).toBeUndefined();
  });
});

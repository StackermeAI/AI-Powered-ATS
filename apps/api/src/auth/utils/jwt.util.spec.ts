import { describe, expect, it } from "@jest/globals";
import { parseJwtExpiresInSeconds, signJwt } from "./jwt.util";

describe("jwt util", () => {
  it("falls back to the default expiry when the configured value is blank", () => {
    expect(parseJwtExpiresInSeconds("")).toBe(60 * 60 * 24 * 7);
  });

  it("signs tokens with a valid expiry", () => {
    const token = signJwt(
      {
        sub: "user-1",
        sessionId: "session-1",
        email: "test@example.com",
        role: "ADMIN",
        organizationId: "org-1",
        name: "Test User",
      },
      "development-only-jwt-secret",
      "7d",
    );

    expect(token.split(".")).toHaveLength(3);
  });
});
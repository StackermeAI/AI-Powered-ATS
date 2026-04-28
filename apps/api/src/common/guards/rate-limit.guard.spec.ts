import { HttpException } from "@nestjs/common";
import { describe, expect, it } from "@jest/globals";

import { RateLimitGuard } from "./rate-limit.guard";

function createContext(ip: string, path = "/api/auth/login") {
  return {
    getClass: () => null,
    getHandler: () => null,
    switchToHttp: () => ({
      getRequest: () => ({
        ip,
        method: "POST",
        path,
        route: {
          path,
        },
      }),
    }),
  } as never;
}

describe("RateLimitGuard", () => {
  it("blocks requests after the configured limit", () => {
    const previousMax = process.env.RATE_LIMIT_MAX_REQUESTS;
    const previousWindow = process.env.RATE_LIMIT_WINDOW_SECONDS;
    process.env.RATE_LIMIT_MAX_REQUESTS = "1";
    process.env.RATE_LIMIT_WINDOW_SECONDS = "60";
    const guard = new RateLimitGuard();

    expect(guard.canActivate(createContext("203.0.113.10", "/rate-limit-test"))).toBe(true);
    expect(() => guard.canActivate(createContext("203.0.113.10", "/rate-limit-test"))).toThrow(
      HttpException,
    );

    process.env.RATE_LIMIT_MAX_REQUESTS = previousMax;
    process.env.RATE_LIMIT_WINDOW_SECONDS = previousWindow;
  });
});

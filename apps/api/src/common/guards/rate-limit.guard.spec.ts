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

  it("does not apply the auth login override to the login route", () => {
    const previousMax = process.env.RATE_LIMIT_MAX_REQUESTS;
    const previousWindow = process.env.RATE_LIMIT_WINDOW_SECONDS;
    const previousLoginMax = process.env.AUTH_LOGIN_RATE_LIMIT_MAX;
    const previousLoginWindow = process.env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS;

    process.env.RATE_LIMIT_MAX_REQUESTS = "2";
    process.env.RATE_LIMIT_WINDOW_SECONDS = "60";
    process.env.AUTH_LOGIN_RATE_LIMIT_MAX = "1";
    process.env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS = "60";

    const guard = new RateLimitGuard();

    expect(guard.canActivate(createContext("203.0.113.10", "/api/auth/login"))).toBe(true);
    expect(guard.canActivate(createContext("203.0.113.10", "/api/auth/login"))).toBe(true);
    expect(() => guard.canActivate(createContext("203.0.113.10", "/api/auth/login"))).toThrow(
      HttpException,
    );

    process.env.RATE_LIMIT_MAX_REQUESTS = previousMax;
    process.env.RATE_LIMIT_WINDOW_SECONDS = previousWindow;
    process.env.AUTH_LOGIN_RATE_LIMIT_MAX = previousLoginMax;
    process.env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS = previousLoginWindow;
  });
});

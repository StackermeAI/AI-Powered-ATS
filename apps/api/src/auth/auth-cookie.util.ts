import { randomBytes } from "node:crypto";
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME } from "./auth-cookie.constants";
import { DEFAULT_JWT_EXPIRES_IN } from "./auth.constants";
import { parseJwtExpiresInSeconds } from "./utils/jwt.util";

type HeaderBag = {
  cookie?: string;
};

type CookieResponse = {
  cookie?: (
    name: string,
    value: string,
    options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: "lax" | "none";
      path: string;
      maxAge?: number;
    },
  ) => void;
  clearCookie?: (
    name: string,
    options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: "lax" | "none";
      path: string;
    },
  ) => void;
  setHeader?: (name: string, value: string | string[]) => void;
};

function getCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite = process.env.AUTH_COOKIE_SAME_SITE?.toLowerCase();

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: sameSite === "none" ? "none" as const : "lax" as const,
    path: "/",
  };
}

export function getAuthCookie(headers: HeaderBag) {
  const cookieHeader = headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(";").map((entry) => entry.trim());
  const cookie = cookies.find((entry) => entry.startsWith(`${AUTH_COOKIE_NAME}=`));

  if (!cookie) {
    return null;
  }

  return decodeURIComponent(cookie.slice(AUTH_COOKIE_NAME.length + 1));
}

export function getCsrfCookie(headers: HeaderBag) {
  const cookieHeader = headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(";").map((entry) => entry.trim());
  const cookie = cookies.find((entry) => entry.startsWith(`${CSRF_COOKIE_NAME}=`));

  if (!cookie) {
    return null;
  }

  return decodeURIComponent(cookie.slice(CSRF_COOKIE_NAME.length + 1));
}

export function setAuthCookie(response: CookieResponse, token: string) {
  const maxAge = parseJwtExpiresInSeconds(process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN) * 1000;
  const csrfToken = randomBytes(24).toString("base64url");

  if (response.cookie) {
    response.cookie(AUTH_COOKIE_NAME, token, {
      ...getCookieOptions(),
      maxAge,
    });
    response.cookie(CSRF_COOKIE_NAME, csrfToken, {
      ...getCookieOptions(),
      httpOnly: false,
      maxAge,
    });
    return;
  }

  response.setHeader?.(
    "Set-Cookie",
    [
      `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Max-Age=${Math.floor(maxAge / 1000)}; Path=/; HttpOnly; SameSite=${getCookieOptions().sameSite};${getCookieOptions().secure ? " Secure;" : ""}`,
      `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; Max-Age=${Math.floor(maxAge / 1000)}; Path=/; SameSite=${getCookieOptions().sameSite};${getCookieOptions().secure ? " Secure;" : ""}`,
    ],
  );
}

export function clearAuthCookie(response: CookieResponse) {
  if (response.clearCookie) {
    response.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
    response.clearCookie(CSRF_COOKIE_NAME, {
      ...getCookieOptions(),
      httpOnly: false,
    });
    return;
  }

  response.setHeader?.(
    "Set-Cookie",
    [
      `${AUTH_COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; SameSite=${getCookieOptions().sameSite};${getCookieOptions().secure ? " Secure;" : ""}`,
      `${CSRF_COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=${getCookieOptions().sameSite};${getCookieOptions().secure ? " Secure;" : ""}`,
    ],
  );
}

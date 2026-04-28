import { AUTH_COOKIE_NAME } from "./auth-cookie.constants";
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

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" as const : "lax" as const,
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

export function setAuthCookie(response: CookieResponse, token: string) {
  const maxAge = parseJwtExpiresInSeconds(process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN) * 1000;

  if (response.cookie) {
    response.cookie(AUTH_COOKIE_NAME, token, {
      ...getCookieOptions(),
      maxAge,
    });
    return;
  }

  response.setHeader?.(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Max-Age=${Math.floor(maxAge / 1000)}; Path=/; HttpOnly; SameSite=${getCookieOptions().sameSite};${getCookieOptions().secure ? " Secure;" : ""}`,
  );
}

export function clearAuthCookie(response: CookieResponse) {
  if (response.clearCookie) {
    response.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
    return;
  }

  response.setHeader?.(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; SameSite=${getCookieOptions().sameSite};${getCookieOptions().secure ? " Secure;" : ""}`,
  );
}

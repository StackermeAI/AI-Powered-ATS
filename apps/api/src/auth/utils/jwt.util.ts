import { createHmac, timingSafeEqual } from "node:crypto";
import { DEFAULT_JWT_EXPIRES_IN } from "../auth.constants";
import type { JwtPayload } from "../types/jwt-payload.type";

function encodeBase64Url(value: string) {
  return Buffer.from(value).toString("base64url");
}

function decodeBase64Url<T>(value: string) {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as T;
}

function parseExpiresIn(expiresIn: string) {
  const trimmed = expiresIn.trim();

  if (!trimmed) {
    return parseExpiresIn(DEFAULT_JWT_EXPIRES_IN);
  }

  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }

  const match = /^(\d+)([smhd])$/i.exec(trimmed);

  if (!match) {
    throw new Error(`Unsupported JWT expiry value: ${expiresIn}`);
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 60 * 60 * 24,
  };

  return amount * multipliers[unit];
}

export function parseJwtExpiresInSeconds(expiresIn: string) {
  return parseExpiresIn(expiresIn);
}

function createSignature(input: string, secret: string) {
  return createHmac("sha256", secret).update(input).digest("base64url");
}

export function signJwt(payload: Omit<JwtPayload, "iat" | "exp">, secret: string, expiresIn: string) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = encodeBase64Url(
    JSON.stringify({
      ...payload,
      iat: issuedAt,
      exp: issuedAt + parseExpiresIn(expiresIn),
    }),
  );
  const unsignedToken = `${header}.${body}`;
  const signature = createSignature(unsignedToken, secret);

  return `${unsignedToken}.${signature}`;
}

export function verifyJwt(token: string, secret: string) {
  const [header, payload, signature] = token.split(".");

  if (!header || !payload || !signature) {
    throw new Error("Malformed token");
  }

  const expectedSignature = createSignature(`${header}.${payload}`, secret);
  const providedBuffer = Buffer.from(signature, "base64url");
  const expectedBuffer = Buffer.from(expectedSignature, "base64url");

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    throw new Error("Invalid token signature");
  }

  const decodedPayload = decodeBase64Url<JwtPayload>(payload);

  if (decodedPayload.exp <= Math.floor(Date.now() / 1000)) {
    throw new Error("Token expired");
  }

  return decodedPayload;
}

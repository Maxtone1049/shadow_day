// Random tokens, hashing and signed values (unsubscribe links, email links).
import { randomBytes, createHash, createHmac, timingSafeEqual, randomInt } from "node:crypto";

/** URL-safe random token. 32 bytes = 256 bits of entropy. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Numeric one-time code (for SMS and email verification). */
export function numericCode(digits = 6): string {
  let out = "";
  for (let i = 0; i < digits; i++) out += String(randomInt(0, 10));
  return out;
}

/** SHA-256 hex digest. Session tokens and codes are stored only as hashes. */
export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function hmac(secret: string, data: string): string {
  return createHmac("sha256", secret).update(data, "utf8").digest("base64url");
}

/**
 * Signs a small payload with an expiry. Used for unsubscribe links and similar
 * links that must work without a login but cannot be forged.
 * Format: base64url(json).signature
 */
export function signValue(secret: string, payload: Record<string, unknown>, ttlSeconds: number, now = Date.now()): string {
  if (!secret || secret.length < 32) throw new Error("Signing secret must be at least 32 characters.");
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(now / 1000) + ttlSeconds }), "utf8").toString("base64url");
  return `${body}.${hmac(secret, body)}`;
}

export function verifySignedValue<T = Record<string, unknown>>(secret: string, token: string, now = Date.now()): T | null {
  if (typeof token !== "string" || token.length > 2048) return null;
  const dot = token.indexOf(".");
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!safeEqual(sig, hmac(secret, body))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof data.exp !== "number" || data.exp * 1000 < now) return null;
    return data as T;
  } catch {
    return null;
  }
}

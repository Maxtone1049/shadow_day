// Verifies payment provider webhooks so nobody can fake a "payment succeeded" call.
// Paystack signs the raw request body with HMAC-SHA512 using your secret key and
// sends it in the x-paystack-signature header.
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyPaystackSignature(rawBody: string, signature: string | null, secretKey: string): boolean {
  if (!signature || !secretKey) return false;
  const expected = createHmac("sha512", secretKey).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * ID-check provider webhooks: HMAC-SHA256 of the exact raw body (hex), compared
 * in constant time. The result is then re-fetched server-to-server anyway.
 */
export function verifyHmacSha256(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

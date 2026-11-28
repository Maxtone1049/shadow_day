// Field-level encryption for sensitive personal data (phone numbers, guardian
// contacts) using AES-256-GCM, plus a keyed "blind index" so we can look a
// value up without storing it in plain text.
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

export type KeyRing = { current: string; keys: Record<string, Buffer> };

/** Parses FIELD_ENCRYPTION_KEYS like "v2:base64key,v1:base64key" (first one is current). */
export function parseKeyRing(spec: string): KeyRing {
  const keys: Record<string, Buffer> = {};
  let current = "";
  for (const part of spec.split(",").map((s) => s.trim()).filter(Boolean)) {
    const [id, b64] = part.split(":");
    const key = Buffer.from(b64 ?? "", "base64");
    if (!id || key.length !== 32) throw new Error("Each field encryption key must be 32 bytes, base64 encoded.");
    keys[id] = key;
    if (!current) current = id;
  }
  if (!current) throw new Error("FIELD_ENCRYPTION_KEYS is empty.");
  return { current, keys };
}

/** Output format: <keyId>.<iv>.<tag>.<ciphertext>, all base64url. */
export function encryptField(ring: KeyRing, plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", ring.keys[ring.current], iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [ring.current, iv.toString("base64url"), tag.toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptField(ring: KeyRing, value: string): string {
  const [id, ivB, tagB, ctB] = value.split(".");
  const key = ring.keys[id];
  if (!key || !ivB || !tagB || ctB === undefined) throw new Error("Cannot decrypt field.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ctB, "base64url")), decipher.final()]).toString("utf8");
}

/** Deterministic keyed hash for exact-match lookups (for example, find user by phone). */
export function blindIndex(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value.trim().toLowerCase(), "utf8").digest("hex");
}

// Password hashing with scrypt (built into Node, no third-party dependency).
// Parameters follow OWASP guidance for scrypt: N=2^17, r=8, p=1.
// Stored format: scrypt$<N>$<r>$<p>$<saltBase64>$<hashBase64>
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";

const N = 2 ** 17;
const R = 8;
const P = 1;
const KEY_LEN = 64;
const SALT_LEN = 16;
const MAX_MEM = 256 * 1024 * 1024;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

// A short list of the most common passwords. Extend with a larger list
// (for example the "Have I Been Pwned" k-anonymity API) in production.
const COMMON = new Set([
  "password", "password1", "password123", "1234567890", "12345678910",
  "qwertyuiop", "iloveyou12", "shadowday1", "nigeria123", "lagos12345",
  "abcdefghij", "0123456789", "letmein123", "welcome123", "admin12345",
]);

function scryptAsync(pw: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pw.normalize("NFKC"), salt, KEY_LEN, { N: n, r, p, maxmem: MAX_MEM }, (err, key) => {
      if (err) reject(err);
      else resolve(key as Buffer);
    });
  });
}

/** Returns a reason string if the password is not acceptable, otherwise null. */
export function checkPasswordPolicy(pw: string, context: string[] = []): string | null {
  if (typeof pw !== "string") return "Password is required.";
  const len = [...pw].length;
  if (len < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (len > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  const lower = pw.toLowerCase();
  if (COMMON.has(lower)) return "This password is too common. Choose another.";
  for (const c of context) {
    if (c && c.length >= 4 && lower.includes(c.toLowerCase())) {
      return "Don't include your name, email or phone number in your password.";
    }
  }
  return null;
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(SALT_LEN);
  const key = await scryptAsync(pw, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  if (typeof pw !== "string" || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  const salt = Buffer.from(parts[4], "base64");
  const expected = Buffer.from(parts[5], "base64");
  const actual = await scryptAsync(pw, salt, n, r, p);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** True when a stored hash uses weaker parameters than today's and should be re-hashed at next login. */
export function needsRehash(stored: string): boolean {
  const parts = stored.split("$");
  return parts[0] !== "scrypt" || Number(parts[1]) < N || Number(parts[2]) < R;
}

/** A pre-computed hash used to keep login timing the same when the account does not exist. */
export const DUMMY_HASH =
  "scrypt$131072$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(KEY_LEN).toString("base64");

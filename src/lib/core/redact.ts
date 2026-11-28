// Removes sensitive values before anything is written to logs or error trackers.

const SECRET_KEYS = [
  "password", "passwordhash", "newpassword", "currentpassword", "token", "accesstoken", "refreshtoken",
  "sessiontoken", "authorization", "cookie", "set-cookie", "otp", "code", "secret", "apikey", "api_key",
  "totpsecret", "cardnumber", "cvv", "pin", "bvn", "nin", "accountnumber", "signature", "x-paystack-signature",
];
const PARTIAL_KEYS = ["email", "phone", "guardianphone", "ip"];

function norm(k: string): string {
  return k.toLowerCase().replace(/[^a-z0-9_-]/g, "");
}

function maskPartial(value: string): string {
  if (value.includes("@")) {
    const [user, domain] = value.split("@");
    return `${user.slice(0, 1)}***@${domain}`;
  }
  if (value.length <= 4) return "****";
  return `${"*".repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
}

// Catches secrets that appear inside free text, for example in an error message.
const INLINE_PATTERNS: [RegExp, string][] = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]"],
  [/(sk|pk)_(live|test)_[A-Za-z0-9]+/g, "$1_$2_[REDACTED]"],
  [/mongodb(\+srv)?:\/\/[^\s"']+/gi, "mongodb://[REDACTED]"],
  [/\b\d{13,19}\b/g, "[REDACTED_NUMBER]"],
];

export function redactString(s: string): string {
  let out = s;
  for (const [re, rep] of INLINE_PATTERNS) out = out.replace(re, rep);
  return out;
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[TRUNCATED]";
  if (typeof value === "string") return redactString(value);
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    if (value instanceof Error) {
      return { name: value.name, message: redactString(value.message) };
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const nk = norm(k);
      if (SECRET_KEYS.includes(nk)) out[k] = "[REDACTED]";
      else if (PARTIAL_KEYS.includes(nk) && typeof v === "string") out[k] = maskPartial(v);
      else out[k] = redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

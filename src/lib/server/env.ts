import "server-only";
import { z } from "zod";
import { normalizeOrigin } from "@/lib/core/origin";

// All secrets are read here, on the server only. The "server-only" import makes
// the build fail if any browser component tries to import this file.

const secret = (name: string) =>
  z.string({ required_error: `${name} is required` }).min(32, `${name} must be at least 32 characters`);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  // "staging" lets a production build use Paystack test keys. The live site uses "production".
  APP_ENV: z.enum(["production", "staging"]).default("production"),
  // Accepts "example.com", "https://example.com/" or a quoted value; stored as a clean origin.
  APP_ORIGIN: z.preprocess((v) => (typeof v === "string" ? normalizeOrigin(v) ?? v : v), z.string().url()),
  EXTRA_ALLOWED_ORIGINS: z.string().optional().default(""),
  MONGODB_URI: z.string().startsWith("mongodb"),
  MONGODB_DB: z.string().min(1),
  SIGNING_SECRET: secret("SIGNING_SECRET"),
  BLIND_INDEX_SECRET: secret("BLIND_INDEX_SECRET"),
  FIELD_ENCRYPTION_KEYS: z.string().min(10),
  PAYSTACK_SECRET_KEY: z.string().optional().default(""),
  RESEND_API_KEY: z.string().optional().default(""),
  // SMTP (used instead of Resend when SMTP_HOST is set).
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  // true = TLS from the first byte (port 465). false = STARTTLS upgrade (port 587), which is then required.
  SMTP_SECURE: z.enum(["true", "false"]).optional().transform((v) => (v === undefined ? undefined : v === "true")),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  EMAIL_FROM: z.string().default("Shadowday <hello@example.com>"),
  TERMII_API_KEY: z.string().optional().default(""),
  TERMII_SENDER_ID: z.string().default("Shadowday"),
  // ID checks (NIN + selfie) through a licensed provider using NIMC's consent-based
  // NINAuth. "none" switches ID checks off; "mock" is for staging and tests only.
  IDENTITY_PROVIDER: z.enum(["none", "mock"]).default("none"),
  IDENTITY_API_KEY: z.string().optional().default(""),
  IDENTITY_WEBHOOK_SECRET: z.string().optional().default(""),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // Only variable names are printed, never their values.
    const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid server configuration: ${names}`);
  }
  if (parsed.data.NODE_ENV === "production") {
    if (!parsed.data.APP_ORIGIN.startsWith("https://")) throw new Error("APP_ORIGIN must use https in production.");
    if (parsed.data.APP_ENV === "production" && !parsed.data.PAYSTACK_SECRET_KEY.startsWith("sk_live_")) throw new Error("A live Paystack key is required in production.");
    // Staging may run with payments switched off (no key), but never with a live key.
    if (parsed.data.APP_ENV === "staging" && parsed.data.PAYSTACK_SECRET_KEY && !parsed.data.PAYSTACK_SECRET_KEY.startsWith("sk_test_")) throw new Error("Staging must use a Paystack test key.");
    if (parsed.data.APP_ENV === "production" && parsed.data.IDENTITY_PROVIDER === "mock") throw new Error("The mock ID provider can't be used in production.");
    if (parsed.data.IDENTITY_PROVIDER !== "none" && parsed.data.IDENTITY_WEBHOOK_SECRET.length < 32) throw new Error("IDENTITY_WEBHOOK_SECRET must be at least 32 characters.");
  }
  cached = parsed.data;
  return cached;
}

/** Production build? Read directly so error handling never depends on config being valid. */
export function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

export function allowedOrigins(): string[] {
  const e = env();
  return [e.APP_ORIGIN, ...e.EXTRA_ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)];
}

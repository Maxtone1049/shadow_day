// Rate limiting with a sliding-window counter. The store is pluggable:
// MemoryStore for tests and local development, MongoStore (server) in production
// so limits hold across every server instance.

export type RateStore = {
  /** Adds one hit for key in the window starting at windowStart and returns the new count. */
  incr(key: string, windowStart: number, ttlMs: number): Promise<number>;
  get(key: string, windowStart: number): Promise<number>;
};

export type RateRule = { limit: number; windowMs: number };

/** Named rules. Login and code checks are strict; reads are generous. */
export const RULES = {
  login: { limit: 5, windowMs: 15 * 60_000 },
  signup: { limit: 5, windowMs: 60 * 60_000 },
  otp: { limit: 5, windowMs: 15 * 60_000 },
  passwordReset: { limit: 3, windowMs: 60 * 60_000 },
  write: { limit: 60, windowMs: 60_000 },
  read: { limit: 300, windowMs: 60_000 },
  upload: { limit: 10, windowMs: 60 * 60_000 },
  sos: { limit: 10, windowMs: 10 * 60_000 },
  publicForm: { limit: 5, windowMs: 60 * 60_000 },
} satisfies Record<string, RateRule>;

export type RateResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

export async function checkRate(store: RateStore, key: string, rule: RateRule, now = Date.now()): Promise<RateResult> {
  const windowStart = Math.floor(now / rule.windowMs) * rule.windowMs;
  const prevStart = windowStart - rule.windowMs;
  const current = await store.incr(key, windowStart, rule.windowMs * 2);
  const previous = await store.get(key, prevStart);
  const elapsed = (now - windowStart) / rule.windowMs;
  const weighted = previous * (1 - elapsed) + current;
  const allowed = weighted <= rule.limit;
  const retryAfterSeconds = allowed ? 0 : Math.ceil((windowStart + rule.windowMs - now) / 1000);
  return { allowed, remaining: Math.max(0, Math.floor(rule.limit - weighted)), retryAfterSeconds };
}

export class MemoryStore implements RateStore {
  private map = new Map<string, { count: number; expires: number }>();
  async incr(key: string, windowStart: number, ttlMs: number): Promise<number> {
    const k = `${key}:${windowStart}`;
    const now = Date.now();
    const entry = this.map.get(k);
    if (!entry || entry.expires < now) {
      this.map.set(k, { count: 1, expires: now + ttlMs });
      return 1;
    }
    entry.count += 1;
    return entry.count;
  }
  async get(key: string, windowStart: number): Promise<number> {
    return this.map.get(`${key}:${windowStart}`)?.count ?? 0;
  }
}

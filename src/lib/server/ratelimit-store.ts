import "server-only";
import { col } from "./db";
import type { RateStore } from "@/lib/core/ratelimit";

type RateDoc = { _id: string; count: number; expiresAt: Date };

// Shared across all server instances. A TTL index on expiresAt cleans old windows.
export class MongoRateStore implements RateStore {
  async incr(key: string, windowStart: number, ttlMs: number): Promise<number> {
    const c = await col<RateDoc>("rate_limits");
    const res = await c.findOneAndUpdate(
      { _id: `${key}:${windowStart}` },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + ttlMs) } },
      { upsert: true, returnDocument: "after" },
    );
    return res?.count ?? 1;
  }
  async get(key: string, windowStart: number): Promise<number> {
    const c = await col<RateDoc>("rate_limits");
    return (await c.findOne({ _id: `${key}:${windowStart}` }))?.count ?? 0;
  }
}

export const rateStore = new MongoRateStore();

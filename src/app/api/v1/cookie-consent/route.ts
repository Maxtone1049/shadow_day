import { randomUUID } from "node:crypto";
import { api, ok } from "@/lib/server/http";
import { col } from "@/lib/server/db";
import { cookieConsentSchema } from "@/lib/validation";

type ConsentLog = { _id: string; userId: string | null; analytics: boolean; version: string; at: Date };

// Records the cookie choice as proof of consent. No IP address is stored.
export const POST = api({ auth: "optional", rate: "write" }, async (ctx) => {
  const input = await ctx.body(cookieConsentSchema);
  const c = await col<ConsentLog>("cookie_consents");
  await c.insertOne({ _id: randomUUID(), userId: ctx.actor?.id ?? null, analytics: input.analytics, version: input.version, at: new Date() });
  return ok({ ok: true });
});

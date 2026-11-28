import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";

export const GET = api({ auth: "required", permission: "audit:read", rate: "read" }, async (ctx) => {
  const before = ctx.req.nextUrl.searchParams.get("before");
  const filter = before && !Number.isNaN(Date.parse(before)) ? { at: { $lt: new Date(before) } } : {};
  const items = await (await C.audit()).find(filter).sort({ at: -1 }).limit(100).toArray();
  return ok({ items });
});

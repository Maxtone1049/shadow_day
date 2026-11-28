import { z } from "zod";
import { api, ok, notFound, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

const schema = z.object({ action: z.enum(["pause", "unpause"]), reason: z.string().trim().min(3).max(1000) });

// Pause a listing for moderation or safety (the Lead can't republish it), or lift the pause.
export const POST = api({ auth: "required", permission: "audit:read", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  if (!can(actor, "content:moderate") && !can(actor, "lead:suspend")) throw forbidden();
  const id = uuidParam(ctx.params.id);
  const { action, reason } = await ctx.body(schema);
  const set = action === "pause" ? { status: "paused" as const, pausedByAdmin: true, updatedAt: new Date() } : { pausedByAdmin: false, updatedAt: new Date() };
  const res = await (await C.listings()).updateOne({ _id: id }, { $set: set });
  if (res.matchedCount === 0) throw notFound();
  await audit({ actorId: actor.id, action: `listing.admin_${action}`, targetType: "listing", targetId: id, reason });
  return ok({ ok: true });
});

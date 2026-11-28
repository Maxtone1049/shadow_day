import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { claimUpdateSchema } from "@/lib/validation";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

export const POST = api({ auth: "required", permission: "claims:manage", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const input = await ctx.body(claimUpdateSchema);
  const now = new Date();
  const update: Record<string, unknown> = { $set: { status: input.status, updatedAt: now, ...(input.insurerReference ? { insurerReference: input.insurerReference } : {}) } };
  if (input.note) update.$push = { notes: { by: ctx.actor!.id, body: input.note, at: now } };
  const res = await (await C.claims()).updateOne({ _id: id }, update);
  if (res.matchedCount === 0) throw notFound();
  await audit({ actorId: ctx.actor!.id, action: "claim.updated", targetType: "claim", targetId: id, meta: { status: input.status } });
  return ok({ ok: true });
});

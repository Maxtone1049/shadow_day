import { randomUUID } from "node:crypto";
import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { safetyCloseSchema } from "@/lib/validation";
import { uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// Close an SOS case with an outcome; optionally open an insurance claim for it.
export const POST = api({ auth: "required", permission: "safety:manage", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { outcome, createClaim } = await ctx.body(safetyCloseSchema);
  const safety = await C.safety();
  const c = await safety.findOne({ _id: id });
  if (!c) throw notFound();
  const now = new Date();
  await safety.updateOne({ _id: id, status: "open" }, { $set: { status: "closed", closedAt: now, outcome } });
  let claimId: string | null = null;
  if (createClaim) {
    claimId = randomUUID();
    await (await C.claims()).insertOne({ _id: claimId, bookingId: c.bookingId, safetyCaseId: id, summary: outcome, amountMinor: 0, status: "open", insurerReference: "", notes: [], createdBy: ctx.actor!.id, createdAt: now, updatedAt: now });
  }
  await audit({ actorId: ctx.actor!.id, action: "safety.closed", targetType: "safety_case", targetId: id, reason: outcome, meta: { claimId } });
  return ok({ ok: true, claimId });
});

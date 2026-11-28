import { randomUUID } from "node:crypto";
import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { claimCreateSchema } from "@/lib/validation";
import { audit } from "@/lib/server/audit";

export const POST = api({ auth: "required", permission: "claims:manage", rate: "write" }, async (ctx) => {
  const input = await ctx.body(claimCreateSchema);
  if (!(await (await C.bookings()).findOne({ _id: input.bookingId }, { projection: { _id: 1 } }))) throw notFound();
  const id = randomUUID();
  const now = new Date();
  await (await C.claims()).insertOne({ _id: id, bookingId: input.bookingId, safetyCaseId: input.safetyCaseId ?? null, summary: input.summary, amountMinor: input.amountMinor, status: "open", insurerReference: "", notes: [], createdBy: ctx.actor!.id, createdAt: now, updatedAt: now });
  await audit({ actorId: ctx.actor!.id, action: "claim.created", targetType: "claim", targetId: id });
  return ok({ ok: true, claimId: id }, 201);
});

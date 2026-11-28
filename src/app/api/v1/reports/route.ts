import { randomUUID } from "node:crypto";
import { z } from "zod";
import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { reportSchema } from "@/lib/validation";
import { bookingForActor } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// Report a message, review, listing or person to the moderation team.
// You can only report things you can see.
const schema = reportSchema.and(z.object({ targetType: z.enum(["message", "review", "listing", "user"]), targetId: z.string().uuid() }));

export const POST = api({ auth: "required", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  const input = await ctx.body(schema);
  if (input.targetType === "message") {
    const m = await (await C.messages()).findOne({ _id: input.targetId }, { projection: { bookingId: 1 } });
    if (!m) throw notFound();
    await bookingForActor(actor, m.bookingId); // throws 404 if not theirs
  } else if (input.targetType === "review") {
    if (!(await (await C.reviews()).findOne({ _id: input.targetId, hiddenAt: null }, { projection: { _id: 1 } }))) throw notFound();
  } else if (input.targetType === "listing") {
    if (!(await (await C.listings()).findOne({ _id: input.targetId, status: "published" }, { projection: { _id: 1 } }))) throw notFound();
  } else {
    // People can report someone they share a booking with.
    const shared = await (await C.bookings()).findOne({
      $or: [
        { guestUserId: actor.id, leadUserId: input.targetId },
        { leadUserId: actor.id, guestUserId: input.targetId },
        { guardianUserId: actor.id, leadUserId: input.targetId },
      ],
    }, { projection: { _id: 1 } });
    if (!shared) throw notFound();
  }
  const id = randomUUID();
  await (await C.reports()).insertOne({
    _id: id,
    targetType: input.targetType,
    targetId: input.targetId,
    reporterId: actor.id,
    reason: input.reason,
    details: input.details,
    status: "open",
    resolvedBy: null,
    resolvedAt: null,
    resolution: null,
    createdAt: new Date(),
  });
  await audit({ actorId: actor.id, action: "report.created", targetType: input.targetType, targetId: input.targetId, meta: { reason: input.reason } });
  return ok({ ok: true, message: "Thanks. Our team will look at this. If anyone is in danger, call 112." }, 201);
});

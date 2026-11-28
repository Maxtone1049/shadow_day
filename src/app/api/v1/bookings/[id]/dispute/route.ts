import { randomUUID } from "node:crypto";
import { api, ok, ApiError, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { disputeSchema } from "@/lib/validation";
import { canDispute } from "@/lib/core/platform";
import { bookingForActor, uuidParam } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";

// "The day was very different from its description": guests (or guardians)
// can report a problem up to 7 days after the day (Refund Policy). The Lead's
// payout for that day is held until Shadowday resolves it.

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const { b, side } = await bookingForActor(ctx.actor!, uuidParam(ctx.params.id));
  const d = await (await C.disputes()).findOne({ bookingId: b._id });
  return ok({
    canDispute: (side === "guest" || side === "guardian") && !d && canDispute(b, Date.now()),
    dispute: d && side !== "lead" ? { status: d.status, reason: d.reason, refundMinor: d.refundMinor, resolution: d.resolution } : d ? { status: d.status } : null,
  });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  const { b, side } = await bookingForActor(actor, uuidParam(ctx.params.id));
  if (side !== "guest" && side !== "guardian") throw forbidden();
  if (!canDispute(b, Date.now())) throw new ApiError(409, "Problems can be reported up to 7 days after the day.", "window_closed");
  const input = await ctx.body(disputeSchema);
  const id = randomUUID();
  try {
    await (await C.disputes()).insertOne({
      _id: id,
      bookingId: b._id,
      guestUserId: b.guestUserId ?? actor.id,
      leadUserId: b.leadUserId,
      reason: input.reason,
      details: input.details,
      status: "open",
      refundMinor: 0,
      resolvedBy: null,
      resolvedAt: null,
      resolution: null,
      createdAt: new Date(),
    });
  } catch {
    throw new ApiError(409, "You've already reported a problem with this day.", "duplicate");
  }
  await (await C.bookings()).updateOne({ _id: b._id }, { $set: { disputeOpen: true, updatedAt: new Date() } });
  await audit({ actorId: actor.id, action: "dispute.opened", targetType: "dispute", targetId: id, meta: { reason: input.reason } });
  return ok({ ok: true, message: "Thanks for telling us. Our team will review it and reply within 3 working days." }, 201);
});

import { randomUUID } from "node:crypto";
import { api, ok, ApiError, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { messageSchema } from "@/lib/validation";
import { maskContactDetails } from "@/lib/core/platform";
import { bookingForActor, participantIds, uuidParam, nudge } from "@/lib/server/features";
import { audit } from "@/lib/server/audit";
import { checkRate } from "@/lib/core/ratelimit";
import { rateStore } from "@/lib/server/ratelimit-store";

// Messages between a guest (and their guardian), the Lead and, for group days,
// the school or employer. Access follows the booking's record-level scope.
// Contact details are masked so conversations stay on Shadowday, which
// protects under 18s. Staff with booking:read:any can read for safety and
// support; every staff read is audited.

// Not before a guardian has approved a day for an under 18 (pending_consent).
const OPEN_FOR_MESSAGES = ["confirmed", "checked_in", "completed"];

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const actor = ctx.actor!;
  const { b, side } = await bookingForActor(actor, uuidParam(ctx.params.id));
  if (side === "admin") {
    // One audit entry per staff member, per conversation, per hour (the page refreshes itself).
    const first = await checkRate(rateStore, `msgview:${actor.id}:${b._id}`, { limit: 1, windowMs: 60 * 60_000 });
    if (first.allowed) await audit({ actorId: actor.id, action: "messages.viewed", targetType: "booking", targetId: b._id });
  }
  const rows = await (await C.messages()).find({ bookingId: b._id }).sort({ createdAt: 1 }).limit(500).toArray();
  return ok({
    canSend: side !== "admin" && OPEN_FOR_MESSAGES.includes(b.status),
    items: rows.map((m) => ({
      _id: m._id,
      senderRole: m.senderRole,
      mine: m.senderId === actor.id,
      body: m.hiddenAt ? "This message was removed by Shadowday." : m.body,
      hidden: !!m.hiddenAt,
      masked: m.masked,
      createdAt: m.createdAt,
    })),
  });
});

export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  const { b, side } = await bookingForActor(actor, uuidParam(ctx.params.id));
  if (side === "admin") throw forbidden();
  if (side === "org" && actor.orgRole === "org_viewer") throw forbidden();
  if (!OPEN_FOR_MESSAGES.includes(b.status)) throw new ApiError(409, "Messages open once the booking is confirmed.", "closed");
  const { body } = await ctx.body(messageSchema);
  const { text, masked } = maskContactDetails(body);
  const now = new Date();
  const msg = {
    _id: randomUUID(),
    bookingId: b._id,
    participantIds: participantIds(b),
    senderId: actor.id,
    senderRole: side,
    body: text,
    masked,
    hiddenAt: null,
    createdAt: now,
    expireAt: new Date(Math.max(b.endsAt.getTime(), now.getTime()) + 365 * 86_400_000),
  };
  await (await C.messages()).insertOne(msg);
  // Tell the other side there's a message (no content in the email).
  const toGuestSide = side === "lead";
  if (toGuestSide) {
    await nudge(b.guestUserId, `msg:${b._id}`, "New message about your shadow day", "Your Lead sent you a message on Shadowday.", `/account/bookings/${b._id}#messages`);
    await nudge(b.guardianUserId, `msg:${b._id}`, "New message about a shadow day", "There's a new message about a shadow day you approved.", `/account/bookings/${b._id}#messages`);
  } else {
    await nudge(b.leadUserId, `msg:${b._id}`, "New message from your guest", "A guest sent you a message on Shadowday.", `/lead/bookings/${b._id}`);
  }
  return ok({ message: { _id: msg._id, senderRole: side, mine: true, body: text, hidden: false, masked, createdAt: now } }, 201);
});

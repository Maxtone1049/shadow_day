import { randomUUID } from "node:crypto";
import { api, ok, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { sosSchema } from "@/lib/validation";
import { sendSms } from "@/lib/server/sms";
import { unseal } from "@/lib/server/crypto";
import { log } from "@/lib/server/logger";
import { audit } from "@/lib/server/audit";
import { BUSINESS } from "@/lib/business";

// SOS from a guest or a Lead during a shadow day. Opens a safety case, alerts
// the safety team and, for under 18s, texts the guardian. Location is only
// sent when the person's device shares it, and only for this case.
export const POST = api({ auth: "required", rate: "sos" }, async (ctx) => {
  const actor = ctx.actor!;
  const input = await ctx.body(sosSchema);
  const booking = await (await C.bookings()).findOne({
    _id: input.bookingId,
    $or: [{ guestUserId: actor.id }, { guardianUserId: actor.id }, { leadUserId: actor.id }],
  });
  if (!booking) throw forbidden();

  const caseId = randomUUID();
  await (await C.safety()).insertOne({
    _id: caseId,
    bookingId: booking._id,
    raisedByUserId: actor.id,
    status: "open",
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    openedAt: new Date(),
    closedAt: null,
    outcome: null,
  });
  log.warn("SOS raised", { caseId, bookingId: booking._id });
  await audit({ actorId: actor.id, action: "safety.sos_raised", targetType: "safety_case", targetId: caseId });

  // Alert the 24/7 safety line (replace with your on-call paging tool as you grow).
  if (!BUSINESS.safetyPhone.startsWith("[")) {
    await sendSms(BUSINESS.safetyPhone, `SOS ${booking.reference}: case ${caseId.slice(0, 8)}. Open the admin console now.`);
  }
  if (booking.guestUserId) {
    const guest = await (await C.users()).findOne({ _id: booking.guestUserId });
    if (guest?.ageBand === "15-17" && guest.guardianPhoneEnc) {
      await sendSms(unseal(guest.guardianPhoneEnc), `Shadowday: ${guest.firstName} pressed SOS during their shadow day. Our safety team is calling them now and will call you.`);
    }
  }
  return ok({ ok: true, caseId, emergencyNumber: "112" }, 201);
});

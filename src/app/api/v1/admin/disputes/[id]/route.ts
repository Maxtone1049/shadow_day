import { api, ok, notFound, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { disputeResolveSchema } from "@/lib/validation";
import { uuidParam } from "@/lib/server/features";
import { refundPayment } from "@/lib/server/paystack";
import { sendEmail } from "@/lib/server/mailer";
import { audit } from "@/lib/server/audit";

// Resolve a reported problem with a day: optional full or partial refund to
// the guest. The Lead's payout is released either way (minus any refund,
// which comes from the Lead's share first).
export const POST = api({ auth: "required", permission: "booking:refund", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const { refundMinor, resolution } = await ctx.body(disputeResolveSchema);
  const disputes = await C.disputes();
  const d = await disputes.findOne({ _id: id, status: "open" });
  if (!d) throw notFound();
  const bookings = await C.bookings();
  const b = await bookings.findOne({ _id: d.bookingId });
  if (!b) throw notFound();
  const refundable = b.paidAt ? b.priceMinor - (b.refundedMinor ?? 0) - (b.refundDueMinor ?? 0) : 0;
  if (refundMinor > refundable) throw new ApiError(400, "That's more than can be refunded.", "too_much");
  let sent = true;
  if (refundMinor > 0 && b.paymentReference) sent = await refundPayment(b.paymentReference, refundMinor).catch(() => false);
  const now = new Date();
  await disputes.updateOne({ _id: id }, { $set: { status: refundMinor > 0 ? "resolved_refund" : "resolved_no_refund", refundMinor, resolution, resolvedBy: ctx.actor!.id, resolvedAt: now } });
  const leadKeeps = Math.max(0, b.leadReceivesMinor - refundMinor);
  const update: Record<string, unknown> = { $set: { disputeOpen: false, leadReceivesMinor: leadKeeps, updatedAt: now } };
  if (refundMinor > 0) update.$inc = sent ? { refundedMinor: refundMinor } : { refundDueMinor: refundMinor };
  await bookings.updateOne({ _id: b._id }, update);
  await audit({ actorId: ctx.actor!.id, action: "dispute.resolved", targetType: "dispute", targetId: id, reason: resolution, meta: { refundMinor, sent } });
  const guest = await (await C.users()).findOne({ _id: d.guestUserId }, { projection: { email: 1 } });
  if (guest) await sendEmail({ to: guest.email, subject: "We've reviewed your report", paragraphs: [resolution, refundMinor > 0 ? "Your refund is on its way to your original payment method (5 to 10 business days)." : "No refund was due under our Refund Policy."], kind: "transactional", userId: guest._id });
  return ok({ ok: true, sent });
});

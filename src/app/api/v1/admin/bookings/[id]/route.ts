import { z } from "zod";
import { api, ok, notFound, forbidden, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { can } from "@/lib/core/rbac";
import { uuidParam } from "@/lib/server/features";
import { cancelBooking } from "@/lib/server/cancellation";
import { refundPayment } from "@/lib/server/paystack";
import { audit } from "@/lib/server/audit";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel"), reason: z.string().trim().min(3).max(1000) }),
  z.object({ action: z.literal("refund"), amountMinor: z.number().int().min(1), reason: z.string().trim().min(3).max(1000) }),
]);

// Staff actions on a booking. Cancelling as Shadowday always refunds in full.
// A manual refund can't exceed what was paid minus what was already refunded.
export const POST = api({ auth: "required", permission: "booking:read:any", rate: "write" }, async (ctx) => {
  const actor = ctx.actor!;
  const id = uuidParam(ctx.params.id);
  const input = await ctx.body(schema);
  const bookings = await C.bookings();
  const b = await bookings.findOne({ _id: id });
  if (!b) throw notFound();
  if (input.action === "cancel") {
    if (!can(actor, "booking:cancel:any")) throw forbidden();
    const outcome = await cancelBooking(b, "shadowday", actor.id, input.reason);
    if (!outcome) throw new ApiError(409, "This booking can't be cancelled now.", "not_cancellable");
    return ok({ ok: true, ...outcome });
  }
  if (!can(actor, "booking:refund")) throw forbidden();
  if (!b.paidAt || !b.paymentReference) throw new ApiError(409, "This booking wasn't paid.", "unpaid");
  const already = (b.refundedMinor ?? 0) + (b.refundDueMinor ?? 0);
  if (input.amountMinor > b.priceMinor - already) throw new ApiError(400, "That's more than can be refunded.", "too_much");
  const sent = await refundPayment(b.paymentReference, input.amountMinor).catch(() => false);
  await bookings.updateOne({ _id: id }, sent
    ? { $inc: { refundedMinor: input.amountMinor }, $set: { refundedAt: new Date(), updatedAt: new Date() } }
    : { $inc: { refundDueMinor: input.amountMinor }, $set: { updatedAt: new Date() } });
  await audit({ actorId: actor.id, action: "booking.manual_refund", targetType: "booking", targetId: id, reason: input.reason, meta: { amountMinor: input.amountMinor, sent } });
  return ok({ ok: true, sent, message: sent ? "Refund sent." : "Paystack didn't accept it yet; it's listed under refunds due." });
});

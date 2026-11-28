import "server-only";
import { C, type BookingDoc } from "./db";
import { refundPayment } from "./paystack";
import { audit } from "./audit";
import { log } from "./logger";
import { destroyAllSessions } from "./session";
import { sendEmail } from "./mailer";
import { refundFor } from "@/lib/core/money";

export type CancelledBy = "guest" | "lead" | "shadowday";

/**
 * Cancels a booking and settles the money in one place, following the Refund
 * Policy (refundFor() in core/money.ts):
 *  - refunds go back to the original payment through Paystack straight away;
 *    if Paystack refuses, the amount stays in `refundDueMinor` for Finance
 *  - late guest cancellations become account credit (users.creditMinor)
 * Only bookings that are still open can be cancelled (checked atomically).
 */
export async function cancelBooking(b: BookingDoc, by: CancelledBy, actorId: string | null, reason: string | null) {
  const hoursBefore = (b.startsAt.getTime() - Date.now()) / 3_600_000;
  const outcome = b.paidAt ? refundFor(b.priceMinor, hoursBefore, by, b.format ?? "physical") : { refund: 0, credit: 0 };
  const now = new Date();
  const bookings = await C.bookings();
  const res = await bookings.updateOne(
    { _id: b._id, status: { $in: ["pending_payment", "pending_consent", "confirmed"] } },
    { $set: { status: "cancelled", cancelledBy: by, refundDueMinor: outcome.refund, creditIssuedMinor: outcome.credit, updatedAt: now } },
  );
  if (res.modifiedCount === 0) return null; // already cancelled or started

  if (outcome.credit > 0 && b.guestUserId) {
    await (await C.users()).updateOne({ _id: b.guestUserId }, { $inc: { creditMinor: outcome.credit }, $set: { updatedAt: now } });
  }
  if (outcome.refund > 0 && b.paymentReference) {
    const refunded = await refundPayment(b.paymentReference, outcome.refund).catch(() => false);
    if (refunded) await bookings.updateOne({ _id: b._id }, { $set: { refundDueMinor: 0, refundedMinor: outcome.refund, refundedAt: new Date() } });
    else log.error("Refund needs manual processing", { bookingId: b._id });
  }
  await audit({ actorId, action: "booking.cancelled", targetType: "booking", targetId: b._id, reason, meta: { by, ...outcome } });
  // Let the other side know (no personal details of either side are shared).
  const users = await C.users();
  const notify = by === "guest" ? b.leadUserId : b.guestUserId;
  const u = notify ? await users.findOne({ _id: notify }, { projection: { email: 1, deletionRequestedAt: 1 } }) : null;
  if (u && !u.deletionRequestedAt) {
    await sendEmail({
      to: u.email,
      subject: `Shadow day ${b.reference} was cancelled`,
      paragraphs: by === "guest"
        ? [`Your guest cancelled booking ${b.reference}. The date is free again.`]
        : [`We're sorry: booking ${b.reference} was cancelled.`, outcome.refund > 0 ? "You'll get a full refund to your original payment method within 5 to 10 business days." : "No payment was taken."],
      kind: "transactional",
      userId: u._id,
    }).catch(() => false);
  }
  return outcome;
}

/**
 * Closes an account after a confirmed deletion request: signs out everywhere,
 * stops marketing and cancels upcoming days with a full refund (the person
 * leaving is never charged for leaving, and guests of a departing Lead are
 * refunded in full). Personal data is erased 30 days later by
 * scripts/purge-deleted.mjs.
 */
export async function closeAccount(userId: string, via: "account" | "public_form") {
  const now = new Date();
  const res = await (await C.users()).updateOne(
    { _id: userId, deletionRequestedAt: null },
    { $set: { deletionRequestedAt: now, marketingOptIn: false, marketingOptInAt: null, updatedAt: now } },
  );
  if (res.modifiedCount === 0) return;
  await destroyAllSessions(userId);
  const upcoming = await (await C.bookings())
    .find({ $or: [{ guestUserId: userId }, { leadUserId: userId }], startsAt: { $gt: now }, status: { $in: ["pending_payment", "pending_consent", "confirmed"] } })
    .toArray();
  for (const b of upcoming) await cancelBooking(b, "shadowday", null, "account deleted");
  await audit({ actorId: userId, action: "user.deletion_requested", targetType: "user", targetId: userId, meta: { via, cancelledBookings: upcoming.length } });
}

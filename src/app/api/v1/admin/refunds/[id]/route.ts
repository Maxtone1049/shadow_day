import { api, ok, notFound } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { uuidParam } from "@/lib/server/features";
import { refundPayment } from "@/lib/server/paystack";
import { audit } from "@/lib/server/audit";

// Retry a refund Paystack didn't accept the first time (id = booking id).
export const POST = api({ auth: "required", permission: "booking:refund", rate: "write" }, async (ctx) => {
  const id = uuidParam(ctx.params.id);
  const bookings = await C.bookings();
  const b = await bookings.findOne({ _id: id, refundDueMinor: { $gt: 0 } });
  if (!b || !b.paymentReference || !b.refundDueMinor) throw notFound();
  const amount = b.refundDueMinor;
  const sent = await refundPayment(b.paymentReference, amount).catch(() => false);
  if (sent) await bookings.updateOne({ _id: id, refundDueMinor: amount }, { $set: { refundDueMinor: 0, refundedAt: new Date() }, $inc: { refundedMinor: amount } });
  await audit({ actorId: ctx.actor!.id, action: "refund.retried", targetType: "booking", targetId: id, meta: { amount, sent } });
  return ok({ ok: true, sent, message: sent ? "Refund sent." : "Paystack still refused it. Check the transaction in the Paystack dashboard." });
});

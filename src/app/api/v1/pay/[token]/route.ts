import { api, ok, ApiError } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { guardianPaySchema } from "@/lib/validation";
import { loadPayLink } from "@/lib/server/guardian-pay";
import { initializePayment } from "@/lib/server/paystack";
import { audit } from "@/lib/server/audit";

// Guardian payment link (no sign-in: possession of the SMS link). Shows only
// what the guardian needs to decide; no Lead contact details.
export const GET = api({ auth: "none", rate: "read" }, async (ctx) => {
  const b = await loadPayLink(ctx.params.token);
  const [child, listing] = await Promise.all([
    b.guestUserId ? (await C.users()).findOne({ _id: b.guestUserId }, { projection: { firstName: 1 } }) : null,
    (await C.listings()).findOne({ _id: b.listingId }, { projection: { career: 1, area: 1, city: 1 } }),
  ]);
  return ok({
    childFirstName: child?.firstName ?? "",
    career: listing?.career ?? "",
    area: listing?.area ?? "",
    city: listing?.city ?? "",
    startsAt: b.startsAt,
    priceMinor: b.priceMinor,
    currency: b.currency,
    paid: !!b.paidAt,
    cancelled: b.status === "cancelled",
  });
});

// The guardian's email goes to Paystack for the receipt; Shadowday doesn't keep it.
export const POST = api({ auth: "none", rate: "otp" }, async (ctx) => {
  const token = String(ctx.params.token ?? "");
  const b = await loadPayLink(token);
  if (b.paidAt) return ok({ alreadyPaid: true });
  if (b.status !== "pending_payment") throw new ApiError(409, "This booking can't be paid any more.", "not_payable");
  const { email } = await ctx.body(guardianPaySchema);
  const pay = await initializePayment({
    email,
    amountMinor: b.priceMinor,
    currency: b.currency,
    reference: b.paymentReference ?? b.reference,
    callbackUrl: `${env().APP_ORIGIN}/pay/${encodeURIComponent(token)}`,
    bookingId: b._id,
  });
  await (await C.bookings()).updateOne({ _id: b._id }, { $set: { paymentReference: pay.reference, updatedAt: new Date() } });
  await audit({ actorId: null, action: "booking.guardian_payment_started", targetType: "booking", targetId: b._id });
  return ok({ paymentUrl: pay.authorizationUrl });
});

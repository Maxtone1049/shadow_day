import { NextResponse, type NextRequest } from "next/server";
import { C } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { log } from "@/lib/server/logger";
import { verifyPaystackSignature } from "@/lib/core/webhook";
import { verifyPayment } from "@/lib/server/paystack";
import { startConsent } from "@/lib/server/consent";
import { unseal } from "@/lib/server/crypto";
import { handleTransferEvent } from "@/lib/server/payouts";

// Not wrapped in api(): webhooks come from Paystack's servers, carry no session
// and must be checked against the exact raw body. Three checks before trusting it:
// 1. the HMAC signature, 2. a server-to-server verify call, 3. the amount matches.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 100_000) return new NextResponse(null, { status: 413 });
  if (!verifyPaystackSignature(raw, req.headers.get("x-paystack-signature"), env().PAYSTACK_SECRET_KEY)) {
    log.warn("Rejected webhook with bad signature");
    return new NextResponse(null, { status: 401 });
  }
  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (!event.data?.reference) return NextResponse.json({ ok: true });
  // Lead payouts: transfer.success / transfer.failed / transfer.reversed (re-verified with Paystack).
  if (event.event?.startsWith("transfer.")) {
    await handleTransferEvent(String(event.data.reference));
    return NextResponse.json({ ok: true });
  }
  if (event.event !== "charge.success") return NextResponse.json({ ok: true });

  const reference = String(event.data.reference);
  const bookings = await C.bookings();
  const booking = await bookings.findOne({ paymentReference: reference });
  if (!booking) return NextResponse.json({ ok: true });
  if (booking.paidAt) return NextResponse.json({ ok: true }); // already processed (idempotent)

  const check = await verifyPayment(reference);
  if (!check.paid || check.amountMinor !== booking.priceMinor || check.currency !== booking.currency) {
    log.error("Payment verification mismatch", { bookingId: booking._id });
    return NextResponse.json({ ok: true });
  }

  const guest = booking.guestUserId ? await (await C.users()).findOne({ _id: booking.guestUserId }) : null;
  const minor = guest?.ageBand === "15-17";
  const now = new Date();
  const res = await bookings.updateOne(
    { _id: booking._id, paidAt: null, status: "pending_payment" },
    { $set: { paidAt: now, status: minor ? "pending_consent" : "confirmed", updatedAt: now } },
  );
  // A duplicate webhook delivered at the same moment changes nothing the second time.
  if (res.modifiedCount === 0) return NextResponse.json({ ok: true });

  if (minor && guest?.guardianPhoneEnc) {
    const listing = await (await C.listings()).findOne({ _id: booking.listingId }, { projection: { career: 1 } });
    await startConsent({
      kind: "booking",
      bookingId: booking._id,
      childUserId: guest._id,
      childFirstName: guest.firstName,
      guardianPhoneE164: unseal(guest.guardianPhoneEnc),
      messageIntro: `${guest.firstName} has booked a shadow day with a ${listing?.career ?? "professional"}.`,
    });
  }
  return NextResponse.json({ ok: true });
}

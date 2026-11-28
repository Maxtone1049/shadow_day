import "server-only";
import { C, type BookingDoc } from "./db";
import { ApiError, notFound } from "./http";
import { env } from "./env";
import { unseal } from "./crypto";
import { sendSms } from "./sms";
import { randomToken, sha256 } from "@/lib/core/tokens";

// A teen's in-person day is paid by the guardian, not the teen: the guardian
// gets a payment link by SMS and pays on Paystack with their own email.
// The link token is stored only as a hash and works for 3 days.
const LINK_DAYS = 3;

export async function sendGuardianPaymentLink(input: { booking: BookingDoc; childFirstName: string; guardianPhoneEnc: string; career: string }) {
  const token = randomToken(24);
  await (await C.bookings()).updateOne({ _id: input.booking._id }, { $set: { guardianPayTokenHash: sha256(token), paidByGuardian: true, updatedAt: new Date() } });
  await sendSms(
    unseal(input.guardianPhoneEnc),
    `Shadowday: ${input.childFirstName} would like a shadow day with a ${input.career}. Review and pay: ${env().APP_ORIGIN}/pay/${token}`,
  );
}

export async function loadPayLink(token: string | undefined): Promise<BookingDoc> {
  if (!token || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) throw notFound();
  const b = await (await C.bookings()).findOne({ guardianPayTokenHash: sha256(token), paidByGuardian: true });
  if (!b) throw notFound();
  if (b.status === "pending_payment" && Date.now() - b.createdAt.getTime() > LINK_DAYS * 86_400_000) throw new ApiError(410, "This link has expired. Your child can book again.", "expired");
  return b;
}

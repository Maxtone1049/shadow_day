import "server-only";
import { randomUUID } from "node:crypto";
import { C, type ConsentDoc } from "./db";
import { ApiError, notFound } from "./http";
import { env } from "./env";
import { seal } from "./crypto";
import { sendSms } from "./sms";
import { randomToken, sha256, safeEqual } from "@/lib/core/tokens";
import { CONSENT_TEXT_VERSION } from "@/lib/business";

/**
 * Parental consent for anyone under 18:
 *  - "account": a parent or guardian approves the child's account before any
 *    personal data beyond sign-up is used, and before any booking.
 *  - "booking": they approve each shadow day (and decide on filming).
 * The guardian opens a link from SMS and confirms with a one-time code sent to
 * the same phone, which proves they control that number.
 */
export async function startConsent(input: {
  kind: "account" | "booking";
  bookingId: string | null;
  childUserId: string | null;
  childFirstName: string;
  guardianPhoneE164: string;
  messageIntro: string;
}) {
  const token = randomToken(24);
  await (await C.consents()).insertOne({
    _id: randomUUID(),
    kind: input.kind,
    bookingId: input.bookingId,
    childUserId: input.childUserId,
    childFirstName: input.childFirstName,
    guardianPhoneEnc: seal(input.guardianPhoneE164),
    tokenHash: sha256(token),
    otpHash: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    textVersion: CONSENT_TEXT_VERSION,
    filmingAllowed: null,
    guardianName: null,
    relationship: null,
    signedAt: null,
    withdrawnAt: null,
    createdAt: new Date(),
  });
  const link = `${env().APP_ORIGIN}/consent/${token}`;
  await sendSms(input.guardianPhoneE164, `Shadowday: ${input.messageIntro} Review and approve: ${link}`);
  return token;
}

/** Finds a consent request by its link token. 14-day expiry for unsigned requests. */
export async function loadConsent(token: string | undefined): Promise<ConsentDoc> {
  if (!token || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) throw notFound();
  const consent = await (await C.consents()).findOne({ tokenHash: sha256(token) });
  if (!consent || consent.withdrawnAt) throw notFound();
  if (Date.now() - consent.createdAt.getTime() > 14 * 86_400_000 && !consent.signedAt) throw new ApiError(410, "This link has expired. Ask for a new one.", "expired");
  return consent;
}

/** Checks the one-time code texted to the guardian (10 minutes, 5 tries) and uses it up. */
export async function checkConsentOtp(consent: ConsentDoc, code: string): Promise<void> {
  const consents = await C.consents();
  if (!consent.otpHash || !consent.otpExpiresAt || consent.otpExpiresAt.getTime() < Date.now()) {
    throw new ApiError(400, "Request a new code first.", "code_expired");
  }
  if (consent.otpAttempts >= 5) throw new ApiError(429, "Too many wrong codes. Request a new one.", "code_locked");
  if (!safeEqual(consent.otpHash, sha256(code))) {
    await consents.updateOne({ _id: consent._id }, { $inc: { otpAttempts: 1 } });
    throw new ApiError(400, "That code isn't right.", "code_wrong");
  }
  await consents.updateOne({ _id: consent._id }, { $set: { otpHash: null } });
}

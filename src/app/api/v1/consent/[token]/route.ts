import { api, ok } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { loadConsent, checkConsentOtp } from "@/lib/server/consent";
import { consentSignSchema } from "@/lib/validation";
import { audit } from "@/lib/server/audit";
import { idChecksAvailable } from "@/lib/server/identity";


// What the guardian sees before signing. Only what they need to decide: no
// contact details of the Lead or the child beyond the first name.
export const GET = api({ auth: "none", rate: "read" }, async (ctx) => {
  const consent = await loadConsent(ctx.params.token);
  let day: Record<string, unknown> | null = null;
  if (consent.bookingId) {
    const b = await (await C.bookings()).findOne({ _id: consent.bookingId }, { projection: { listingId: 1, startsAt: 1, endsAt: 1, orgId: 1, groupSize: 1 } });
    const l = b ? await (await C.listings()).findOne({ _id: b.listingId }, { projection: { career: 1, area: 1, city: 1, timeline: 1, task: 1 } }) : null;
    day = b && l ? { career: l.career, area: l.area, city: l.city, startsAt: b.startsAt, endsAt: b.endsAt, timeline: l.timeline, task: l.task, groupSize: b.groupSize } : null;
  }
  let idCheck: null | { available: boolean; status: string | null; videoCallStatus: string | null } = null;
  if (consent.kind === "account" && consent.childUserId && consent.signedAt) {
    const latest = await (await C.guardianVerifications()).find({ childUserId: consent.childUserId }, { projection: { status: 1, videoCallStatus: 1, checkedAt: 1 } }).sort({ createdAt: -1 }).limit(1).next();
    idCheck = { available: idChecksAvailable(), status: latest ? (latest.checkedAt ? latest.status : "in_progress") : null, videoCallStatus: latest?.videoCallStatus ?? null };
  }
  return ok({
    idCheck,
    kind: consent.kind,
    childFirstName: consent.childFirstName,
    signed: !!consent.signedAt,
    filmingAllowed: consent.filmingAllowed,
    textVersion: consent.textVersion,
    day,
  });
});

export const POST = api({ auth: "none", rate: "otp" }, async (ctx) => {
  const consent = await loadConsent(ctx.params.token);
  if (consent.signedAt) return ok({ ok: true, alreadySigned: true });
  const input = await ctx.body(consentSignSchema);
  const consents = await C.consents();
  await checkConsentOtp(consent, input.code);
  const now = new Date();
  await consents.updateOne(
    { _id: consent._id },
    { $set: { signedAt: now, filmingAllowed: input.filmingAllowed, guardianName: input.guardianName, relationship: input.relationship, otpHash: null } },
  );
  if (consent.kind === "account" && consent.childUserId) {
    const users = await C.users();
    await users.updateOne({ _id: consent.childUserId }, { $set: { guardianVerifiedAt: now, updatedAt: now } });
    // SMS approval is the lowest guardian level; never lower a higher one.
    await users.updateOne(
      { _id: consent.childUserId, guardianLevel: { $nin: ["verified", "school_verified"] } },
      { $set: { guardianLevel: "sms_only" } },
    );
  }
  if (consent.kind === "booking" && consent.bookingId) {
    await (await C.bookings()).updateOne(
      { _id: consent.bookingId, status: "pending_consent" },
      { $set: { status: "confirmed", consentId: consent._id, updatedAt: now } },
    );
  }
  await audit({
    actorId: null,
    action: `consent.${consent.kind}.signed`,
    targetType: "consent",
    targetId: consent._id,
    meta: { relationship: input.relationship, filmingAllowed: input.filmingAllowed, textVersion: consent.textVersion },
  });
  return ok({ ok: true });
});

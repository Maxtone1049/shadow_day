import "server-only";
import { randomUUID } from "node:crypto";
import { C, type ConsentDoc, type UserDoc, type GuardianVerificationDoc } from "./db";
import { env } from "./env";
import { ApiError } from "./http";
import { lookupIndex, unseal } from "./crypto";
import { audit } from "./audit";
import { log } from "./logger";
import { verifyHmacSha256 } from "@/lib/core/webhook";
import { guardianRiskFlags, guardianOutcome, adultOutcome, sameFirstName, deviceKey, type RiskFlag } from "@/lib/core/guardian";

// ID checks (NIN + selfie/liveness) through a licensed Nigerian verification
// provider that uses NIMC's consent-based NINAuth. This is the ONLY file that
// handles a NIN (a content test enforces it). The NIN is sent to the provider
// and turned into a keyed hash for duplicate checks; it is never stored, logged
// or returned. Selfie images stay with the provider.

export interface IdentityProvider {
  startNinCheck(input: { nin: string; firstName: string; lastName: string; phone: string; consentRef: string }): Promise<{ providerRef: string; nameMatch: boolean; phoneMatch: boolean }>;
  /** Hosted selfie/liveness page the person is sent to. */
  startLiveness(input: { providerRef: string }): Promise<{ sessionUrl: string }>;
  getResult(providerRef: string): Promise<{ livenessPassed: boolean; faceMatch: boolean; status: "pending" | "done" | "failed" }>;
}

// ---- Mock provider (APP_ENV=staging and tests only; env.ts refuses it in production) ----
// The outcome is chosen by the last digit of the test NIN and carried in the
// reference (never the NIN itself):
//   ...1 name mismatch   ...2 liveness fails   ...3 phone mismatch   anything else passes
const MOCK_REF = /^mock-[0-9a-f-]{36}-([0-3])$/;

const mockProvider: IdentityProvider = {
  async startNinCheck({ nin }) {
    const last = nin.slice(-1);
    const outcome = ["1", "2", "3"].includes(last) ? last : "0";
    return { providerRef: `mock-${randomUUID()}-${outcome}`, nameMatch: outcome !== "1", phoneMatch: outcome !== "3" };
  },
  async startLiveness({ providerRef }) {
    return { sessionUrl: `${env().APP_ORIGIN}/identity/mock/${encodeURIComponent(providerRef)}` };
  },
  async getResult(providerRef) {
    const m = providerRef.match(MOCK_REF);
    if (!m) return { livenessPassed: false, faceMatch: false, status: "failed" };
    const passed = m[1] !== "2";
    return { livenessPassed: passed, faceMatch: passed, status: "done" };
  },
};

export function idChecksAvailable(): boolean {
  return env().IDENTITY_PROVIDER !== "none";
}

export function isMockProvider(): boolean {
  return env().IDENTITY_PROVIDER === "mock" && env().APP_ENV !== "production";
}

function provider(): IdentityProvider {
  if (isMockProvider()) return mockProvider;
  // A live provider adapter is added here once the provider contract is signed
  // (see docs/THIRD_PARTY_SDK_AUDIT.md). Until then ID checks stay switched off.
  throw new ApiError(503, "Online ID checks aren't available yet. Please try again later.", "id_checks_unavailable");
}

/** HMAC check of a provider webhook, using the exact raw body. */
export function verifyIdentityWebhook(rawBody: string, signature: string | null): boolean {
  return verifyHmacSha256(rawBody, signature, env().IDENTITY_WEBHOOK_SECRET);
}

const ninKey = (nin: string) => lookupIndex(`nin:${nin}`);
const phoneKey = (phoneE164: string) => lookupIndex(phoneE164);

// ---- Guardian check (from the SMS consent link, after a fresh OTP) ----

export async function startGuardianIdCheck(input: {
  consent: ConsentDoc;
  details: { firstName: string; lastName: string; relationship: "parent" | "legal_guardian"; nin: string };
  userAgent: string;
  ip: string;
}): Promise<{ sessionUrl: string }> {
  const { consent, details } = input;
  if (consent.kind !== "account" || !consent.childUserId || !consent.signedAt) throw new ApiError(400, "Approve the account first.", "bad_request");
  const childUserId = consent.childUserId;
  const gv = await C.guardianVerifications();
  const latest = await gv.find({ childUserId }).sort({ createdAt: -1 }).limit(1).next();
  if (latest?.status === "verified") throw new ApiError(409, "This ID check is already complete.", "already_verified");

  const phone = unseal(consent.guardianPhoneEnc);
  const p = provider();
  const started = await p.startNinCheck({ nin: details.nin, firstName: details.firstName, lastName: details.lastName, phone, consentRef: consent._id });

  // Same device and network as the teen within the last 10 minutes?
  const fp = lookupIndex(deviceKey(input.userAgent, input.ip));
  const sameDevice = (await (await C.sessions()).countDocuments({ userId: childUserId, deviceFp: fp, lastSeenAt: { $gte: new Date(Date.now() - 10 * 60_000) } })) > 0;

  const startFlags: RiskFlag[] = [];
  if (sameDevice) startFlags.push("same_device_as_teen");
  if (consent.guardianName && !sameFirstName(consent.guardianName, details.firstName)) startFlags.push("name_differs_from_consent");

  const doc: GuardianVerificationDoc = {
    _id: randomUUID(),
    childUserId,
    guardianFirstName: details.firstName,
    guardianLastName: details.lastName,
    relationship: details.relationship,
    method: "nin_selfie",
    providerRef: started.providerRef,
    ninIndex: ninKey(details.nin),
    phoneIndex: phoneKey(phone),
    nameMatch: started.nameMatch,
    phoneMatch: started.phoneMatch,
    livenessPassed: false,
    status: "pending",
    riskFlags: startFlags,
    videoCallStatus: "not_required",
    verifiedBy: null,
    checkedAt: null,
    createdAt: new Date(),
    decidedAt: null,
  };
  await gv.insertOne(doc);
  await audit({ actorId: null, action: "identity.guardian.started", targetType: "guardian_verification", targetId: doc._id, meta: { childUserId, consentId: consent._id, nameMatch: started.nameMatch, phoneMatch: started.phoneMatch } });
  return p.startLiveness({ providerRef: started.providerRef });
}

// ---- Adult's own check (for in-person days) ----

export async function startAdultIdCheck(input: {
  user: UserDoc;
  details: { firstName: string; lastName: string; phone: string; nin: string };
}): Promise<{ sessionUrl: string }> {
  const { user, details } = input;
  if (user.ageBand !== "18+") throw new ApiError(403, "Under 18s are verified through their parent or guardian.", "forbidden");
  if (user.verificationLevel === "id_verified") throw new ApiError(409, "Your ID is already verified.", "already_verified");
  const p = provider();
  const started = await p.startNinCheck({ nin: details.nin, firstName: details.firstName, lastName: details.lastName, phone: details.phone, consentRef: user._id });
  const id = randomUUID();
  await (await C.idVerifications()).insertOne({
    _id: id,
    userId: user._id,
    providerRef: started.providerRef,
    ninIndex: ninKey(details.nin),
    // The account's first name must match the ID too.
    nameMatch: started.nameMatch && sameFirstName(user.firstName, details.firstName),
    livenessPassed: false,
    status: "pending",
    createdAt: new Date(),
    decidedAt: null,
  });
  await audit({ actorId: user._id, action: "identity.adult.started", targetType: "id_verification", targetId: id, meta: { nameMatch: started.nameMatch } });
  return p.startLiveness({ providerRef: started.providerRef });
}

// ---- Result (webhook, or the mock page in staging) ----

/** Re-fetches the result from the provider (server-to-server) and records the outcome. */
export async function finalizeIdCheck(providerRef: string): Promise<void> {
  if (!/^[A-Za-z0-9_.:-]{6,200}$/.test(providerRef)) return;
  const gv = await C.guardianVerifications();
  const guardian = await gv.findOne({ providerRef, checkedAt: null });
  const adult = guardian ? null : await (await C.idVerifications()).findOne({ providerRef, status: "pending" });
  if (!guardian && !adult) return; // unknown or already processed (idempotent)

  const result = await provider().getResult(providerRef);
  if (result.status === "pending") return;
  const livenessPassed = result.status === "done" && result.livenessPassed && result.faceMatch;
  const now = new Date();

  if (adult) {
    const status = adultOutcome({ nameMatch: adult.nameMatch, livenessPassed: result.livenessPassed, faceMatch: result.faceMatch && result.status === "done" });
    const r = await (await C.idVerifications()).updateOne({ _id: adult._id, status: "pending" }, { $set: { status, livenessPassed, decidedAt: now } });
    if (r.modifiedCount === 0) return;
    if (status === "verified") await (await C.users()).updateOne({ _id: adult.userId }, { $set: { verificationLevel: "id_verified", updatedAt: now } });
    await audit({ actorId: null, action: `identity.adult.${status}`, targetType: "id_verification", targetId: adult._id, meta: { userId: adult.userId, nameMatch: adult.nameMatch, livenessPassed } });
    return;
  }

  const g = guardian!;
  const notRevoked = { status: { $ne: "revoked" as const } };
  const [ninChildren, phoneChildren, teen] = await Promise.all([
    g.ninIndex ? gv.distinct("childUserId", { ninIndex: g.ninIndex, ...notRevoked }) : Promise.resolve([g.childUserId]),
    g.phoneIndex ? gv.distinct("childUserId", { phoneIndex: g.phoneIndex, ...notRevoked }) : Promise.resolve([g.childUserId]),
    (await C.users()).findOne({ _id: g.childUserId }, { projection: { phoneIndex: 1 } }),
  ]);
  const flags = guardianRiskFlags({
    childrenForNin: new Set([...ninChildren, g.childUserId]).size,
    childrenForPhone: new Set([...phoneChildren, g.childUserId]).size,
    guardianPhoneIsTeenPhone: !!teen?.phoneIndex && teen.phoneIndex === g.phoneIndex,
    sameDeviceAsTeen: g.riskFlags.includes("same_device_as_teen"),
    nameMatch: g.nameMatch,
    nameMatchesConsent: !g.riskFlags.includes("name_differs_from_consent"),
    phoneMatch: g.phoneMatch,
    livenessPassed,
  });
  const outcome = guardianOutcome(flags);
  const r = await gv.updateOne(
    { _id: g._id, checkedAt: null },
    { $set: { livenessPassed, riskFlags: flags, status: outcome.status, videoCallStatus: outcome.videoCallStatus, checkedAt: now, decidedAt: outcome.status === "pending" ? null : now } },
  );
  if (r.modifiedCount === 0) return;
  if (outcome.status === "verified") {
    await (await C.users()).updateOne({ _id: g.childUserId, ageBand: "15-17" }, { $set: { guardianLevel: "verified", updatedAt: now } });
  }
  if (flags.length) log.warn("Guardian ID check flagged for staff review", { verificationId: g._id, flags });
  await audit({ actorId: null, action: `identity.guardian.${outcome.status}`, targetType: "guardian_verification", targetId: g._id, meta: { childUserId: g.childUserId, flags, videoCallStatus: outcome.videoCallStatus } });
}

import { randomUUID, randomInt } from "node:crypto";
import { z } from "zod";
import { api, ok, ApiError, forbidden, badRequest, notEligible } from "@/lib/server/http";
import { C, col } from "@/lib/server/db";
import { listingsRepo } from "@/lib/server/repo";
import { orgMemberScope } from "@/lib/core/rbac";
import { priceBreakdown } from "@/lib/core/money";
import { seal, unseal, lookupIndex } from "@/lib/server/crypto";
import { startConsent } from "@/lib/server/consent";
import { randomToken } from "@/lib/core/tokens";
import { audit } from "@/lib/server/audit";
import { canBookOrgMember } from "@/lib/core/eligibility";
import { offers } from "@/lib/core/formats";
import { latestApplication } from "@/lib/server/lead";

type OrgMember = { _id: string; orgId: string; firstName: string; className: string; under18: boolean; guardianPhoneEnc: string | null; guardianLevel?: "none" | "sms_only" | "verified" | "school_verified" };
type OrgDoc = { _id: string; type: "school" | "employer"; verifiedAt: Date | null; packageDaysLeft: number };

const schema = z.object({
  listingId: z.string().uuid(),
  startsAt: z.string().datetime(),
  memberIds: z.array(z.string().uuid()).min(1).max(12),
});

// A school or employer books a group day, paid from its yearly package.
// Members are checked against the organisation's own records (record-level
// scope), and each under-18 student's guardian gets a consent request.
export const POST = api({ auth: "required", rate: "write", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.orgId || (actor.orgRole !== "org_admin" && actor.orgRole !== "org_teacher")) throw forbidden();
  const input = await ctx.body(schema);

  const org = await (await col<OrgDoc>("orgs")).findOne({ _id: actor.orgId });
  if (!org?.verifiedAt) throw new ApiError(403, "Your organisation is still being verified.", "org_unverified");
  if (org.packageDaysLeft < 1) throw new ApiError(402, "Your package has no group days left.", "package_empty");

  const scope = orgMemberScope(actor);
  if (!scope) throw forbidden();
  const members = await (await col<OrgMember>("org_members")).find({ $and: [scope, { _id: { $in: input.memberIds } }] }).toArray();
  if (members.length !== input.memberIds.length) throw badRequest("Some selected people aren't in your organisation.");

  const listing = await listingsRepo.publicById(input.listingId);
  if (!listing) throw new ApiError(404, "This shadow day is no longer available.", "not_found");
  if (org.type === "school" && !listing.acceptsTeens) throw new ApiError(403, "This Lead doesn't host students.", "adults_only");
  // Group days are in person.
  if (!offers(listing, "physical")) throw new ApiError(400, "This Lead only offers virtual sessions, which can't be booked as group days yet.", "format_not_offered");
  if (members.length > listing.maxGuests) throw badRequest(`This Lead can host up to ${listing.maxGuests} people.`);

  // Each under-18 member needs a verified guardian (ID check or school records)
  // for an in-person day. Every group day is in person for now.
  const leadTeenApproved = members.some((m) => m.under18) ? ((await latestApplication(listing.leadUserId))?.teensApproved ?? false) : false;
  for (const m of members) {
    const e = canBookOrgMember({ under18: m.under18, guardianLevel: m.guardianLevel ?? "none", format: "physical", leadTeenApproved, venueType: listing.venueType });
    if (!e.ok) {
      const nextStep = e.reason === "guardian_id_required"
        ? `${m.firstName}'s guardian hasn't been verified yet. Confirm their guardian from your school records, or ask the guardian to complete the ID check.`
        : e.nextStep;
      throw notEligible({ reason: e.reason, nextStep });
    }
  }

  const startsAt = new Date(input.startsAt);
  if (startsAt.getTime() < Date.now() + 5 * 86_400_000) throw badRequest("Book group days at least 5 days ahead, so guardians have time to sign.");

  const bookingId = randomUUID();
  const code = String(randomInt(0, 10_000)).padStart(4, "0");
  const price = priceBreakdown(listing.priceMinor);
  const now = new Date();
  await (await C.bookings()).insertOne({
    _id: bookingId,
    reference: `GB-${randomToken(6).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8)}`,
    listingId: listing._id,
    leadUserId: listing.leadUserId,
    guestUserId: null,
    guardianUserId: null,
    orgId: actor.orgId,
    groupSize: members.length,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 6 * 3_600_000),
    format: "physical",
    status: org.type === "school" ? "pending_consent" : "confirmed",
    priceMinor: 0,
    commissionMinor: 0,
    leadReceivesMinor: price.leadReceives * members.length,
    currency: listing.currency,
    checkInCodeHash: lookupIndex(`${bookingId}:${code}`),
    checkInCodeEnc: seal(code),
    paymentReference: null,
    paidAt: now,
    consentId: null,
    createdAt: now,
    updatedAt: now,
  });
  await (await col<OrgDoc>("orgs")).updateOne({ _id: org._id }, { $inc: { packageDaysLeft: -1 } });

  let consentsSent = 0;
  if (org.type === "school") {
    for (const m of members) {
      if (!m.guardianPhoneEnc) continue;
      await startConsent({
        kind: "booking",
        bookingId,
        childUserId: null,
        childFirstName: m.firstName,
        guardianPhoneE164: unseal(m.guardianPhoneEnc),
        messageIntro: `${m.firstName}'s school has invited them to a shadow day with a ${listing.career}.`,
      });
      consentsSent++;
    }
  }
  await audit({ actorId: actor.id, action: "org.group_booked", targetType: "booking", targetId: bookingId, meta: { size: members.length } });
  return ok({ bookingId, consentsSent, missingGuardianContact: members.length - consentsSent }, 201);
});

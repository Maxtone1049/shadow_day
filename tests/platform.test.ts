import { test } from "node:test";
import assert from "node:assert/strict";
import {
  maskContactDetails, canReview, canDispute, payoutEligible, groupPayouts, lagosDateKey, isDateKey,
  applyRating, roleChangeAllowed, canApprovePayout, csvCell,
} from "../src/lib/core/platform.ts";

const DAY = 86_400_000;

test("messages: contact details are masked", () => {
  for (const s of [
    "email me at tolu.ade@gmail.com",
    "call 0803 123 4567",
    "my number is +234-803-123-4567",
    "see www.example.com/me",
    "https://wa.me/2348031234567",
    "whatsapp: tolu99",
    "follow @tolu_makes",
    "my site is tolu.ng",
  ]) {
    const r = maskContactDetails(s);
    assert.equal(r.masked, true, s);
    assert.ok(!/\d{7}|@gmail|www\.|https?:|tolu99|tolu_makes|tolu\.ng/.test(r.text), `${s} -> ${r.text}`);
  }
});

test("messages: ordinary text is untouched", () => {
  const s = "See you at 9am! Bring a notebook and wear closed shoes. The studio is on the 2nd floor.";
  assert.deepEqual(maskContactDetails(s), { text: s, masked: false });
});

test("reviews only after a checked-in day, within 30 days", () => {
  const end = new Date(Date.UTC(2027, 0, 10, 14));
  assert.equal(canReview({ status: "checked_in", endsAt: end }, end.getTime() - 1000), false);
  assert.equal(canReview({ status: "checked_in", endsAt: end }, end.getTime() + DAY), true);
  assert.equal(canReview({ status: "confirmed", endsAt: end }, end.getTime() + DAY), false);
  assert.equal(canReview({ status: "completed", endsAt: end }, end.getTime() + 31 * DAY), false);
});

test("disputes within 7 days of the day", () => {
  const end = new Date(Date.UTC(2027, 0, 10, 14));
  assert.equal(canDispute({ status: "checked_in", endsAt: end }, end.getTime() + 6 * DAY), true);
  assert.equal(canDispute({ status: "checked_in", endsAt: end }, end.getTime() + 8 * DAY), false);
  assert.equal(canDispute({ status: "cancelled", endsAt: end }, end.getTime() + DAY), false);
});

test("payouts: only finished, undisputed, unpaid days after the dispute window", () => {
  const end = new Date(Date.UTC(2027, 0, 10, 14));
  const later = end.getTime() + 8 * DAY;
  assert.equal(payoutEligible({ status: "completed", endsAt: end }, later), true);
  assert.equal(payoutEligible({ status: "completed", endsAt: end }, end.getTime() + 2 * DAY), false);
  assert.equal(payoutEligible({ status: "completed", endsAt: end, payoutId: "p1" }, later), false);
  assert.equal(payoutEligible({ status: "completed", endsAt: end, disputeOpen: true }, later), false);
  assert.equal(payoutEligible({ status: "cancelled", endsAt: end }, later), false);
});

test("payouts group per Lead and currency", () => {
  const g = groupPayouts([
    { _id: "a", leadUserId: "L1", leadReceivesMinor: 2_000_000, currency: "NGN" },
    { _id: "b", leadUserId: "L1", leadReceivesMinor: 1_000_000, currency: "NGN" },
    { _id: "c", leadUserId: "L2", leadReceivesMinor: 500_000, currency: "NGN" },
  ]);
  assert.equal(g.length, 2);
  assert.deepEqual(g.find((x) => x.leadUserId === "L1"), { leadUserId: "L1", currency: "NGN", amountMinor: 3_000_000, bookingIds: ["a", "b"] });
});

test("Lagos date keys and validation", () => {
  assert.equal(lagosDateKey(new Date("2027-03-01T23:30:00Z")), "2027-03-02");
  assert.equal(lagosDateKey(new Date("2027-03-01T08:00:00Z")), "2027-03-01");
  assert.equal(isDateKey("2027-02-29"), false);
  assert.equal(isDateKey("2028-02-29"), true);
  assert.equal(isDateKey("2027-1-1"), false);
});

test("rating totals never go negative", () => {
  assert.deepEqual(applyRating(0, 0, 5, 1), { ratingSum: 5, ratingCount: 1 });
  assert.deepEqual(applyRating(5, 1, 5, -1), { ratingSum: 0, ratingCount: 0 });
  assert.deepEqual(applyRating(9, 2, 4, -1), { ratingSum: 5, ratingCount: 1 });
});

test("admin role changes: super admin only, not self, never remove the last super admin", () => {
  const base = { actorId: "A", actorRoles: ["super_admin"], targetId: "B", nextAdminRoles: ["admin_ops"], targetIsSuperAdmin: false, superAdminCount: 1 };
  assert.equal(roleChangeAllowed(base).ok, true);
  assert.equal(roleChangeAllowed({ ...base, actorRoles: ["admin_ops"] }).ok, false);
  assert.equal(roleChangeAllowed({ ...base, targetId: "A" }).ok, false);
  assert.equal(roleChangeAllowed({ ...base, nextAdminRoles: ["lead"] }).ok, false);
  assert.equal(roleChangeAllowed({ ...base, targetIsSuperAdmin: true, nextAdminRoles: [] }).ok, false);
  assert.equal(roleChangeAllowed({ ...base, targetIsSuperAdmin: true, nextAdminRoles: [], superAdminCount: 2 }).ok, true);
});

test("payout four-eyes rule and CSV injection guard", () => {
  assert.equal(canApprovePayout("A", "A"), false);
  assert.equal(canApprovePayout("A", "B"), true);
  assert.equal(csvCell("=HYPERLINK(1)"), `"'=HYPERLINK(1)"`);
  assert.equal(csvCell('a"b'), `"a""b"`);
});

// ---- Verification levels: who may book which format ----
import { canBook, canBookOrgMember, guardianLevelOf, verificationLevelOf, canRaiseLevel } from "../src/lib/core/eligibility.ts";

const adult = { ageBand: "18+" as const, guardianLevel: "none" as const, leadTeenApproved: false, venueType: "studio_or_workshop" as const, guardianCallDone: false };
const teen = { ageBand: "15-17" as const, verificationLevel: "basic" as const, leadTeenApproved: true, venueType: "office_with_reception" as const, guardianCallDone: true };

test("eligibility: adult, basic: virtual yes, physical needs an ID check", () => {
  assert.deepEqual(canBook({ ...adult, verificationLevel: "basic", format: "virtual" }), { ok: true });
  const r = canBook({ ...adult, verificationLevel: "basic", format: "physical" });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.reason, "id_required");
    assert.match(r.nextStep, /verify your id/i);
  }
});

test("eligibility: adult, id_verified: virtual and physical", () => {
  assert.deepEqual(canBook({ ...adult, verificationLevel: "id_verified", format: "virtual" }), { ok: true });
  assert.deepEqual(canBook({ ...adult, verificationLevel: "id_verified", format: "physical" }), { ok: true });
});

test("eligibility: 15-17, sms_only: virtual yes, physical no", () => {
  assert.deepEqual(canBook({ ...teen, guardianLevel: "sms_only", format: "virtual" }), { ok: true });
  const r = canBook({ ...teen, guardianLevel: "sms_only", format: "physical" });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, "guardian_id_required");
});

test("eligibility: 15-17, verified or school_verified: virtual yes; physical only with a teen-approved Lead at a staffed venue", () => {
  for (const guardianLevel of ["verified", "school_verified"] as const) {
    assert.deepEqual(canBook({ ...teen, guardianLevel, format: "virtual" }), { ok: true });
    assert.deepEqual(canBook({ ...teen, guardianLevel, format: "physical" }), { ok: true });
    assert.deepEqual(canBook({ ...teen, guardianLevel, format: "physical", venueType: "shared_workspace" }), { ok: true });
    const notApproved = canBook({ ...teen, guardianLevel, format: "physical", leadTeenApproved: false });
    assert.equal(notApproved.ok === false && notApproved.reason, "lead_not_teen_approved");
    for (const venueType of ["studio_or_workshop", "outdoor_site", null, undefined] as const) {
      const r = canBook({ ...teen, guardianLevel, format: "physical", venueType });
      assert.equal(r.ok === false && r.reason, "venue_not_suitable", String(venueType));
    }
    // Virtual days don't depend on the Lead's teen approval or the venue.
    assert.deepEqual(canBook({ ...teen, guardianLevel, format: "virtual", leadTeenApproved: false, venueType: null }), { ok: true });
  }
});

test("eligibility: 15-17 without guardian approval can't book anything", () => {
  for (const format of ["virtual", "physical"] as const) {
    const r = canBook({ ...teen, guardianLevel: "none", format });
    assert.equal(r.ok === false && r.reason, "guardian_approval_required");
  }
});

test("eligibility: a teen's own verificationLevel never unlocks physical days", () => {
  const r = canBook({ ...teen, verificationLevel: "id_verified", guardianLevel: "sms_only", format: "physical" });
  assert.equal(r.ok, false);
});

test("eligibility: group days follow the teen rules for under 18s only", () => {
  const base = { format: "physical" as const, leadTeenApproved: true, venueType: "office_with_reception" as const };
  assert.deepEqual(canBookOrgMember({ ...base, under18: false, guardianLevel: "none" }), { ok: true });
  assert.equal(canBookOrgMember({ ...base, under18: true, guardianLevel: "none" }).ok, false);
  assert.equal(canBookOrgMember({ ...base, under18: true, guardianLevel: "sms_only" }).ok, false);
  assert.deepEqual(canBookOrgMember({ ...base, under18: true, guardianLevel: "school_verified" }), { ok: true });
  assert.equal(canBookOrgMember({ ...base, under18: true, guardianLevel: "school_verified", venueType: "outdoor_site" }).ok, false);
  assert.deepEqual(canBookOrgMember({ ...base, format: "virtual", under18: true, guardianLevel: "none" }), { ok: true });
});

test("eligibility: older accounts get safe default levels", () => {
  assert.equal(verificationLevelOf({}), "basic");
  assert.equal(guardianLevelOf({ ageBand: "15-17", guardianVerifiedAt: new Date() }), "sms_only");
  assert.equal(guardianLevelOf({ ageBand: "15-17", guardianVerifiedAt: null }), "none");
  assert.equal(guardianLevelOf({ ageBand: "15-17", guardianLevel: "verified", guardianVerifiedAt: new Date() }), "verified");
  assert.equal(guardianLevelOf({ ageBand: "18+", guardianLevel: "verified" }), "none");
  assert.equal(canRaiseLevel({ ageBand: "18+", verificationLevel: "basic", guardianLevel: "none" }), true);
  assert.equal(canRaiseLevel({ ageBand: "18+", verificationLevel: "id_verified", guardianLevel: "none" }), false);
  assert.equal(canRaiseLevel({ ageBand: "15-17", verificationLevel: "basic", guardianLevel: "school_verified" }), false);
});

test("eligibility: a teen's first in-person day needs the staff video call with the guardian", () => {
  const r = canBook({ ...teen, guardianLevel: "verified", format: "physical", guardianCallDone: false });
  assert.equal(r.ok === false && r.reason, "guardian_call_required");
  assert.deepEqual(canBook({ ...teen, guardianLevel: "verified", format: "virtual", guardianCallDone: false }), { ok: true });
});

// ---- Guardian ID checks: risk flags and outcomes ----
import { guardianRiskFlags, guardianOutcome, canStaffPassCall, adultOutcome, sameFirstName, networkPrefix, deviceKey } from "../src/lib/core/guardian.ts";
import { verifyHmacSha256 } from "../src/lib/core/webhook.ts";
import { createHmac } from "node:crypto";

const clean = { childrenForNin: 1, childrenForPhone: 1, guardianPhoneIsTeenPhone: false, sameDeviceAsTeen: false, nameMatch: true, nameMatchesConsent: true, phoneMatch: true, livenessPassed: true };

test("guardian check: a clean result is verified with no call needed", () => {
  assert.deepEqual(guardianRiskFlags(clean), []);
  assert.deepEqual(guardianOutcome([]), { status: "verified", videoCallStatus: "not_required" });
});

test("guardian check: one NIN or phone for 3 children goes to staff review", () => {
  assert.deepEqual(guardianRiskFlags({ ...clean, childrenForNin: 2 }), []);
  const nin = guardianRiskFlags({ ...clean, childrenForNin: 3 });
  assert.deepEqual(nin, ["nin_many_children"]);
  assert.deepEqual(guardianOutcome(nin), { status: "pending", videoCallStatus: "required" });
  assert.deepEqual(guardianRiskFlags({ ...clean, childrenForPhone: 3 }), ["phone_many_children"]);
});

test("guardian check: every risk flag requires a video call", () => {
  const cases: [Partial<typeof clean>, string][] = [
    [{ guardianPhoneIsTeenPhone: true }, "guardian_phone_is_teen_phone"],
    [{ sameDeviceAsTeen: true }, "same_device_as_teen"],
    [{ nameMatch: false }, "name_mismatch"],
    [{ nameMatchesConsent: false }, "name_differs_from_consent"],
    [{ phoneMatch: false }, "phone_mismatch"],
    [{ livenessPassed: false }, "liveness_failed"],
  ];
  for (const [change, flag] of cases) {
    const flags = guardianRiskFlags({ ...clean, ...change });
    assert.deepEqual(flags, [flag]);
    assert.equal(guardianOutcome(flags).videoCallStatus, "required", flag);
    assert.notEqual(guardianOutcome(flags).status, "verified", flag);
  }
});

test("guardian check: failed liveness or name mismatch never unlocks physical days", () => {
  assert.equal(guardianOutcome(["liveness_failed"]).status, "failed");
  assert.equal(guardianOutcome(["name_mismatch"]).status, "pending");
  assert.equal(canStaffPassCall({ status: "failed", livenessPassed: false }), false);
  assert.equal(canStaffPassCall({ status: "revoked", livenessPassed: true }), false);
  assert.equal(canStaffPassCall({ status: "pending", livenessPassed: true }), true);
});

test("adult check: verified only with name match, liveness and face match", () => {
  assert.equal(adultOutcome({ nameMatch: true, livenessPassed: true, faceMatch: true }), "verified");
  assert.equal(adultOutcome({ nameMatch: false, livenessPassed: true, faceMatch: true }), "failed");
  assert.equal(adultOutcome({ nameMatch: true, livenessPassed: false, faceMatch: true }), "failed");
  assert.equal(adultOutcome({ nameMatch: true, livenessPassed: true, faceMatch: false }), "failed");
});

test("names, networks and device keys", () => {
  assert.equal(sameFirstName("Adébáyọ̀", "adebayo"), true);
  assert.equal(sameFirstName("Mary-Jane", "mary jane"), true);
  assert.equal(sameFirstName("Tolu", "Tobi"), false);
  assert.equal(sameFirstName(null, "Tolu"), false);
  assert.equal(networkPrefix("102.89.4.77"), "102.89.4");
  assert.equal(deviceKey("UA", "102.89.4.77"), deviceKey("UA", "102.89.4.200"));
  assert.notEqual(deviceKey("UA", "102.89.4.77"), deviceKey("UA", "102.89.5.77"));
});

test("ID provider webhooks: HMAC-SHA256 over the raw body", () => {
  const body = '{"providerRef":"abc"}';
  const sig = createHmac("sha256", "s3cret").update(body).digest("hex");
  assert.equal(verifyHmacSha256(body, sig, "s3cret"), true);
  assert.equal(verifyHmacSha256(body + " ", sig, "s3cret"), false);
  assert.equal(verifyHmacSha256(body, sig, "other"), false);
  assert.equal(verifyHmacSha256(body, null, "s3cret"), false);
  assert.equal(verifyHmacSha256(body, sig, ""), false);
});

// ---- Formats: virtual, hybrid, physical ----
import { formatsOf, priceFor, minutesFor, changeWindowHours, validVirtualStart, overlaps, hybridUnlock } from "../src/lib/core/formats.ts";
import { refundFor } from "../src/lib/core/money.ts";
import { listingSchema, bookingCreateSchema } from "../src/lib/validation.ts";

test("formats: older listings are in person only; price follows the chosen format", () => {
  assert.deepEqual(formatsOf({}), ["physical"]);
  assert.deepEqual(formatsOf({ formats: [] }), ["physical"]);
  const both = { formats: ["virtual", "physical"] as ("virtual" | "physical")[], priceMinor: 2_500_000, virtualPriceMinor: 500_000, virtualMinutes: 90 };
  assert.equal(priceFor(both, "physical"), 2_500_000);
  assert.equal(priceFor(both, "virtual"), 500_000);
  assert.equal(priceFor({ ...both, formats: ["physical"] }, "virtual"), null);
  assert.equal(priceFor({ ...both, formats: ["virtual"] }, "physical"), null);
  assert.equal(priceFor({ ...both, virtualPriceMinor: 100_000 }, "virtual"), null, "below the ₦2,000 minimum is never offered");
  assert.equal(minutesFor(both, "virtual"), 90);
  assert.equal(minutesFor(both, "physical"), 360);
  assert.equal(minutesFor({ ...both, virtualMinutes: 500 }, "virtual"), 120);
});

test("refunds by format: virtual full refund 24h+ ahead, credit after; in person 72h", () => {
  assert.deepEqual(refundFor(500_000, 25, "guest", "virtual"), { refund: 500_000, credit: 0 });
  assert.deepEqual(refundFor(500_000, 23, "guest", "virtual"), { refund: 0, credit: 500_000 });
  assert.deepEqual(refundFor(2_500_000, 48, "guest", "physical"), { refund: 0, credit: 2_500_000 });
  assert.deepEqual(refundFor(2_500_000, 48, "guest"), { refund: 0, credit: 2_500_000 }, "default is in person");
  assert.deepEqual(refundFor(500_000, 1, "lead", "virtual"), { refund: 500_000, credit: 0 });
  assert.equal(changeWindowHours("virtual"), 24);
  assert.equal(changeWindowHours("physical"), 72);
});

test("virtual start times and Lead clashes", () => {
  assert.equal(validVirtualStart(new Date("2027-03-01T09:30:00+01:00")), true);
  assert.equal(validVirtualStart(new Date("2027-03-01T19:00:00+01:00")), true);
  assert.equal(validVirtualStart(new Date("2027-03-01T07:30:00+01:00")), false);
  assert.equal(validVirtualStart(new Date("2027-03-01T10:15:00+01:00")), false);
  const day = { startsAt: new Date("2027-03-01T08:00:00Z"), endsAt: new Date("2027-03-01T14:00:00Z") };
  assert.equal(overlaps(day, { startsAt: new Date("2027-03-01T13:00:00Z"), endsAt: new Date("2027-03-01T14:00:00Z") }), true);
  assert.equal(overlaps(day, { startsAt: new Date("2027-03-01T14:00:00Z"), endsAt: new Date("2027-03-01T15:00:00Z") }), false);
});

test("hybrid: in person unlocked only by a held virtual session rated 4+ that the Lead would host again", () => {
  const v = { _id: "v1", status: "completed", guestRating: 4, leadWouldHostAgain: true };
  assert.equal(hybridUnlock([v]), "v1");
  assert.equal(hybridUnlock([{ ...v, guestRating: 3 }]), null);
  assert.equal(hybridUnlock([{ ...v, guestRating: null }]), null);
  assert.equal(hybridUnlock([{ ...v, leadWouldHostAgain: false }]), null);
  assert.equal(hybridUnlock([{ ...v, leadWouldHostAgain: undefined }]), null);
  assert.equal(hybridUnlock([{ ...v, status: "cancelled" }]), null);
  assert.equal(hybridUnlock([{ ...v, status: "no_show" }, { ...v, _id: "v2", status: "checked_in", guestRating: 5 }]), "v2");
});

const listingBase = {
  title: "A day in a recording studio", career: "Sound engineer", area: "Surulere", city: "lagos",
  summary: "x".repeat(80), timeline: [{ time: "9:00", activity: "Welcome" }, { time: "11:00", activity: "Watch" }, { time: "14:00", activity: "Try it" }],
  task: "Mix a short track", priceMinor: 2_500_000, maxGuests: 1,
};

test("listings: can't be saved with no format; each format needs its own details", () => {
  assert.equal(listingSchema.safeParse({ ...listingBase, formats: [] }).success, false);
  assert.equal(listingSchema.safeParse({ ...listingBase }).success, false, "formats is required");
  assert.equal(listingSchema.safeParse({ ...listingBase, formats: ["physical"] }).success, false, "in person needs a venue type");
  assert.equal(listingSchema.safeParse({ ...listingBase, formats: ["physical"], venueType: "shared_workspace" }).success, true);
  assert.equal(listingSchema.safeParse({ ...listingBase, formats: ["virtual"], virtualPriceMinor: 150_000, virtualMinutes: 60 }).success, false, "₦2,000 minimum");
  assert.equal(listingSchema.safeParse({ ...listingBase, formats: ["virtual"], virtualPriceMinor: 200_000, virtualMinutes: 150 }).success, false, "60-120 minutes");
  assert.equal(listingSchema.safeParse({ ...listingBase, priceMinor: 0, formats: ["virtual"], virtualPriceMinor: 200_000, virtualMinutes: 60 }).success, true, "virtual-only skips the in-person price");
  assert.equal(listingSchema.safeParse({ ...listingBase, formats: ["physical"], venueType: "outdoor_site", inPersonAfterVirtual: true }).success, false);
});

test("bookings from older apps default to in person", () => {
  const p = bookingCreateSchema.parse({ listingId: "6a1c2b9e-0f0a-4c55-9d43-3b8f2f0c1a11", startsAt: "2027-03-01T08:00:00.000Z", acceptRules: true });
  assert.equal(p.format, "physical");
});

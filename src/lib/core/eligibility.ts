// Who may book which format of shadow day. Pure rules: no I/O, unit-tested in
// tests/platform.test.ts. The server calls these on every booking; the UI only
// uses them to explain the next step.

export type AgeBand = "15-17" | "18+";
export type VerificationLevel = "basic" | "id_verified";
export type GuardianLevel = "none" | "sms_only" | "verified" | "school_verified";
export type DayFormat = "virtual" | "physical";
export type VenueType = "office_with_reception" | "shared_workspace" | "studio_or_workshop" | "outdoor_site";

export const VERIFICATION_LEVELS: readonly VerificationLevel[] = ["basic", "id_verified"];
export const GUARDIAN_LEVELS: readonly GuardianLevel[] = ["none", "sms_only", "verified", "school_verified"];
export const VENUE_TYPES: readonly VenueType[] = ["office_with_reception", "shared_workspace", "studio_or_workshop", "outdoor_site"];

/** Venues where a 15–17 year old may spend a physical day: staffed, shared spaces only. */
export const TEEN_VENUES: readonly VenueType[] = ["office_with_reception", "shared_workspace"];

export type BlockReason =
  | "guardian_approval_required"
  | "guardian_id_required"
  | "guardian_call_required"
  | "id_required"
  | "lead_not_teen_approved"
  | "venue_not_suitable";

export type Eligibility = { ok: true } | { ok: false; reason: BlockReason; nextStep: string };

export type CanBookInput = {
  ageBand: AgeBand;
  verificationLevel: VerificationLevel;
  guardianLevel: GuardianLevel;
  format: DayFormat;
  leadTeenApproved: boolean;
  venueType: VenueType | null | undefined;
  /**
   * 15–17 only: Shadowday staff have video-called the guardian, or the teen
   * already had an in-person day. A teen's first in-person day always needs the call.
   */
  guardianCallDone: boolean;
};

const NEXT_STEP: Record<BlockReason, string> = {
  guardian_approval_required: "Your parent or guardian needs to approve your account first. We've texted them a link.",
  guardian_id_required: "In-person days need a guardian ID check. Ask your parent or guardian to finish the ID check from their text link, or book a virtual day.",
  id_required: "In-person days need an ID check. Verify your ID from your account page, or book a virtual day.",
  guardian_call_required: "Before your first in-person day, Shadowday will have a short video call with your parent or guardian. We'll contact them to arrange it.",
  lead_not_teen_approved: "This Lead isn't approved to host under 18s in person. Book a virtual day or choose a teen-approved Lead.",
  venue_not_suitable: "Under 18s can only spend in-person days at an office with a reception or a shared workspace. Book a virtual day or choose another Lead.",
};

const blocked = (reason: BlockReason): Eligibility => ({ ok: false, reason, nextStep: NEXT_STEP[reason] });

/**
 * | Guest                               | Virtual | Physical                                                        |
 * |-------------------------------------|---------|-----------------------------------------------------------------|
 * | Adult, basic                        | yes     | no (verify ID first)                                            |
 * | Adult, id_verified                  | yes     | yes                                                             |
 * | 15–17, sms_only                     | yes     | no                                                              |
 * | 15–17, verified or school_verified  | yes     | only with a teen-approved Lead at an office/shared workspace,   |
 * |                                     |         | and (first in-person day) after a staff video call with guardian|
 * | 15–17, none (guardian not approved) | no      | no                                                              |
 */
export function canBook(input: CanBookInput): Eligibility {
  if (input.ageBand === "18+") {
    if (input.format === "virtual") return { ok: true };
    return input.verificationLevel === "id_verified" ? { ok: true } : blocked("id_required");
  }
  // 15–17: a guardian must have approved the account by SMS before anything else.
  if (input.guardianLevel === "none") return blocked("guardian_approval_required");
  if (input.format === "virtual") return { ok: true };
  if (input.guardianLevel !== "verified" && input.guardianLevel !== "school_verified") return blocked("guardian_id_required");
  if (!input.leadTeenApproved) return blocked("lead_not_teen_approved");
  if (!input.venueType || !TEEN_VENUES.includes(input.venueType)) return blocked("venue_not_suitable");
  if (!input.guardianCallDone) return blocked("guardian_call_required");
  return { ok: true };
}

/**
 * Group days booked by a school or employer. Under-18 members follow the teen
 * rules (their guardian level is set by a guardian ID check or by the school
 * confirming its own records). Adult members are vouched for by the verified
 * organisation and have no individual ID level.
 */
export function canBookOrgMember(input: {
  under18: boolean;
  guardianLevel: GuardianLevel;
  format: DayFormat;
  leadTeenApproved: boolean;
  venueType: VenueType | null | undefined;
}): Eligibility {
  if (!input.under18) return { ok: true };
  // School group days send their own consent request per booking, so an
  // unapproved account level only matters for in-person days.
  const guardianLevel = input.format === "virtual" && input.guardianLevel === "none" ? "sms_only" : input.guardianLevel;
  // The school's own records (and its staff on the day) stand in for the
  // staff video call that individual bookings need.
  return canBook({ ageBand: "15-17", verificationLevel: "basic", guardianLevel, format: input.format, leadTeenApproved: input.leadTeenApproved, venueType: input.venueType, guardianCallDone: true });
}

/** Adults' level, treating accounts created before levels existed as "basic". */
export function verificationLevelOf(u: { verificationLevel?: VerificationLevel | null }): VerificationLevel {
  return u.verificationLevel ?? "basic";
}

/**
 * Guardian level for 15–17s. Accounts approved by SMS before levels existed
 * count as "sms_only"; adults are always "none".
 */
export function guardianLevelOf(u: { ageBand: AgeBand; guardianLevel?: GuardianLevel | null; guardianVerifiedAt?: Date | null }): GuardianLevel {
  if (u.ageBand !== "15-17") return "none";
  return u.guardianLevel ?? (u.guardianVerifiedAt ? "sms_only" : "none");
}

/** Plain-English label for account pages. */
export function levelLabel(u: { ageBand: AgeBand; verificationLevel: VerificationLevel; guardianLevel: GuardianLevel }): string {
  if (u.ageBand === "18+") return u.verificationLevel === "id_verified" ? "ID verified" : "Basic (email verified)";
  switch (u.guardianLevel) {
    case "none": return "Waiting for guardian approval";
    case "sms_only": return "Guardian approved by text";
    case "verified": return "Guardian ID verified";
    case "school_verified": return "Guardian confirmed by school";
  }
}

/** Whether the person can still raise their level (shows a "Verify" button). */
export function canRaiseLevel(u: { ageBand: AgeBand; verificationLevel: VerificationLevel; guardianLevel: GuardianLevel }): boolean {
  return u.ageBand === "18+" ? u.verificationLevel !== "id_verified" : u.guardianLevel === "none" || u.guardianLevel === "sms_only";
}
